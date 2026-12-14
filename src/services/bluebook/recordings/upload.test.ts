import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { S3Client } from "@aws-sdk/client-s3";
import { sql } from "drizzle-orm";

// Runs only against a local test database: TEST_DATABASE_URL, with the
// bluebook migrations applied. See src/test/setup.ts.
const hasDatabase = !!process.env.TEST_DATABASE_URL;

// Signing a link is local work, so placeholder credentials are enough.
process.env.CLOUDFLARE_ACCOUNT_ID ??= "0123456789abcdef0123456789abcdef";
process.env.R2_ACCESS_KEY_ID ??= "placeholder-key-id";
process.env.R2_SECRET_ACCESS_KEY ??= "placeholder-secret";
process.env.R2_AUDIO_BUCKET ??= "bucket-for-tests";

// Stands in for the bucket: `size` is the uploaded file's size, or null for no file.
const bucket: { size: number | null } = { size: null };
const sent: string[] = [];
const send = spyOn(S3Client.prototype, "send").mockImplementation(
  async (command: object) => {
    sent.push(command.constructor.name);
    if (bucket.size === null) throw { $metadata: { httpStatusCode: 404 } };
    return { ContentLength: bucket.size };
  },
);
afterAll(() => send.mockRestore());

const { db } = hasDatabase ? await import("@/db") : { db: null! };
const {
  startRecordingUploadService: start,
  finishRecordingUploadService: finish,
} = await import("./upload");
const { recordingPlayUrlService: playUrl } = await import("./play");
const { deleteEntryService } = await import("../items/edit");
const { MEMBER, OWNER, resetBluebook } = await import("@/test/bluebook-users");

const recording = async () =>
  (
    await db.execute<Record<string, unknown>>(sql`
      select user_id::int, status, size_bytes::int, duration_ms::int, storage_key,
        waveform::int[]
      from bluebook.recordings where id = 1`)
  ).rows[0];

describe.skipIf(!hasDatabase)("uploading a recording", () => {
  beforeEach(async () => {
    bucket.size = null;
    sent.length = 0;
    await resetBluebook(db);
    await db.execute(sql`
      insert into bluebook.items (url, normalized_url, title) values
        ('a', 'https://example.com/a', 'Item A')`);
    // Entry 1 is the owner's, entry 2 the member's.
    await db.execute(sql`
      insert into bluebook.entries (item_id, consumed_on, user_id) values
        (1, '2026-11-15', 1), (1, '2026-11-15', 3)`);
  });

  test("starts as uploading, with a link to a key under the uploader", async () => {
    const result = await start(MEMBER, 2, "audio/x-m4a");
    if (!result.ok) throw new Error(result.error);
    const row = await recording();
    expect(row).toMatchObject({ user_id: 3, status: "uploading" });
    expect(row.storage_key).toMatch(/^recordings\/3\/[0-9a-f-]{36}\.m4a$/);
    expect(new URL(result.uploadUrl).pathname).toEndWith(`/${row.storage_key}`);
  });

  test("refuses other file types, missing entries and other people's entries", async () => {
    expect((await start(MEMBER, 2, "video/mp4")).ok).toBe(false);
    expect((await start(MEMBER, 99, "audio/webm")).ok).toBe(false);
    expect((await start(MEMBER, 1, "audio/webm")).ok).toBe(false);
    expect((await start(OWNER, 2, "audio/webm")).ok).toBe(true);
  });

  test("becomes ready with the stored size once the file arrives", async () => {
    await start(MEMBER, 2, "audio/webm");
    bucket.size = 1234;
    expect(await finish(MEMBER, 1, 5000, [0, 40, 100])).toEqual({
      ok: true,
      itemId: 1,
    });
    expect(await recording()).toMatchObject({
      status: "ready",
      size_bytes: 1234,
      duration_ms: 5000,
      waveform: [0, 40, 100],
    });
    // Finishing twice changes nothing.
    bucket.size = null;
    expect((await finish(MEMBER, 1, 5000, null)).ok).toBe(true);
  });

  test("fails when the file never arrived", async () => {
    await start(MEMBER, 2, "audio/webm");
    expect((await finish(MEMBER, 1, 5000, null)).ok).toBe(false);
    expect((await recording()).status).toBe("failed");
    expect(sent).not.toContain("DeleteObjectCommand");
  });

  test("fails and deletes a file over 100 MB or 2 hours", async () => {
    await start(MEMBER, 2, "audio/webm");
    bucket.size = 100 * 1024 * 1024 + 1;
    expect((await finish(MEMBER, 1, 5000, null)).ok).toBe(false);
    expect((await recording()).status).toBe("failed");
    expect(sent).toContain("DeleteObjectCommand");

    await db.execute(sql`update bluebook.recordings set status = 'uploading'`);
    bucket.size = 1234;
    expect((await finish(MEMBER, 1, 2 * 60 * 60 * 1000 + 1, null)).ok).toBe(
      false,
    );
    expect((await recording()).status).toBe("failed");
  });

  test("can't be finished by another member", async () => {
    await start(OWNER, 1, "audio/webm");
    bucket.size = 1234;
    expect((await finish(MEMBER, 1, 5000, null)).ok).toBe(false);
    expect((await recording()).status).toBe("uploading");
  });

  test("plays for its maker and admins once ready, and for no one else", async () => {
    await start(MEMBER, 2, "audio/webm");
    expect((await playUrl(MEMBER, 1)).ok).toBe(false);
    bucket.size = 1234;
    await finish(MEMBER, 1, 5000, null);

    const result = await playUrl(MEMBER, 1);
    if (!result.ok) throw new Error(result.error);
    const { storage_key } = await recording();
    expect(new URL(result.url).pathname).toEndWith(`/${storage_key}`);
    expect((await playUrl(OWNER, 1)).ok).toBe(true);
    expect((await playUrl({ id: 99, role: "member" }, 1)).ok).toBe(false);
  });

  test("goes, file and all, when its entry is deleted", async () => {
    await start(MEMBER, 2, "audio/webm");
    bucket.size = 1234;
    await finish(MEMBER, 1, 5000, null);
    sent.length = 0;

    expect((await deleteEntryService(MEMBER, 2)).ok).toBe(true);
    expect(await recording()).toBeUndefined();
    expect(sent).toEqual(["DeleteObjectCommand"]);
  });
});
