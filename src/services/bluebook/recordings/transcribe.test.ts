import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { S3Client } from "@aws-sdk/client-s3";
import { sql } from "drizzle-orm";

// Runs only against a local test database: TEST_DATABASE_URL, with the
// bluebook migrations applied. See src/test/setup.ts.
const hasDatabase = !!process.env.TEST_DATABASE_URL;

process.env.CLOUDFLARE_ACCOUNT_ID ??= "0123456789abcdef0123456789abcdef";
process.env.CLOUDFLARE_AI_TOKEN ??= "placeholder-token";
process.env.R2_ACCESS_KEY_ID ??= "placeholder-key-id";
process.env.R2_SECRET_ACCESS_KEY ??= "placeholder-secret";
process.env.R2_AUDIO_BUCKET ??= "bucket-for-tests";

// Stands in for the bucket: every file holds these three bytes.
const send = spyOn(S3Client.prototype, "send").mockImplementation(async () => ({
  Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
}));

// Stands in for Whisper: answers with `whisper.segments`, or `whisper.status` if it isn't 200.
type WhisperSegment = { start: number; end: number; text: string };
const whisper: { status: number; segments: WhisperSegment[]; calls: number } = {
  status: 200,
  segments: [],
  calls: 0,
};
const fetched = spyOn(globalThis, "fetch").mockImplementation((async () => {
  whisper.calls += 1;
  return Response.json(
    { success: true, result: { segments: whisper.segments } },
    { status: whisper.status },
  );
}) as unknown as typeof fetch);
afterAll(() => {
  send.mockRestore();
  fetched.mockRestore();
});

const { db } = hasDatabase ? await import("@/db") : { db: null! };
const { transcribeRecordingService: transcribe } = await import("./transcribe");
const { MEMBER, OWNER, resetBluebook } = await import("@/test/bluebook-users");

const HELLO = [
  { start: 0, end: 1.5, text: " Hello there." },
  { start: 1.5, end: 2.25, text: " General Kenobi." },
];

const segments = async () =>
  (
    await db.execute<Record<string, unknown>>(sql`
      select position, start_ms::int, end_ms::int, speaker, text
      from bluebook.transcript_segments where recording_id = 1 order by position`)
  ).rows;

const transcribedAt = async () =>
  (
    await db.execute<{ transcribed_at: Date | null }>(
      sql`select transcribed_at from bluebook.recordings where id = 1`,
    )
  ).rows[0].transcribed_at;

describe.skipIf(!hasDatabase)("transcribing a recording", () => {
  beforeEach(async () => {
    whisper.status = 200;
    whisper.segments = HELLO;
    whisper.calls = 0;
    await resetBluebook(db);
    await db.execute(sql`
      insert into bluebook.items (url, normalized_url, title) values
        ('a', 'https://example.com/a', 'Item A')`);
    await db.execute(sql`
      insert into bluebook.entries (item_id, consumed_on, user_id) values
        (1, '2026-11-15', 3)`);
    // Recording 1 is the member's, and ready.
    await db.execute(sql`
      insert into bluebook.recordings (entry_id, user_id, storage_key, content_type, status) values
        (1, 3, 'recordings/3/a.webm', 'audio/webm', 'ready')`);
  });

  test("saves Whisper's segments in order, in milliseconds, trimmed", async () => {
    expect(await transcribe(MEMBER, 1)).toEqual({ ok: true, itemId: 1 });
    expect(await segments()).toEqual([
      {
        position: 0,
        start_ms: 0,
        end_ms: 1500,
        speaker: null,
        text: "Hello there.",
      },
      {
        position: 1,
        start_ms: 1500,
        end_ms: 2250,
        speaker: null,
        text: "General Kenobi.",
      },
    ]);
    expect(await transcribedAt()).not.toBeNull();
  });

  test("is transcribed only once", async () => {
    await transcribe(MEMBER, 1);
    whisper.segments = [{ start: 0, end: 1, text: "Something else." }];
    expect((await transcribe(MEMBER, 1)).ok).toBe(true);
    expect(whisper.calls).toBe(1);
    expect(await segments()).toHaveLength(2);
  });

  test("saves one transcript when two runs overlap", async () => {
    const results = await Promise.all([
      transcribe(MEMBER, 1),
      transcribe(MEMBER, 1),
    ]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(await segments()).toHaveLength(2);
  });

  test("a silent recording is transcribed, with no segments", async () => {
    whisper.segments = [];
    expect((await transcribe(MEMBER, 1)).ok).toBe(true);
    expect(await segments()).toEqual([]);
    expect(await transcribedAt()).not.toBeNull();
  });

  test("saves nothing when Whisper fails, so it can be tried again", async () => {
    whisper.status = 500;
    expect(transcribe(MEMBER, 1)).rejects.toThrow();
    expect(await segments()).toEqual([]);
    expect(await transcribedAt()).toBeNull();

    whisper.status = 200;
    expect((await transcribe(MEMBER, 1)).ok).toBe(true);
    expect(await segments()).toHaveLength(2);
  });

  test("is for its maker and admins, and only once it's ready", async () => {
    expect((await transcribe({ id: 99, role: "member" }, 1)).ok).toBe(false);
    expect((await transcribe(MEMBER, 99)).ok).toBe(false);
    await db.execute(sql`update bluebook.recordings set status = 'uploading'`);
    expect((await transcribe(MEMBER, 1)).ok).toBe(false);
    expect(whisper.calls).toBe(0);

    await db.execute(sql`update bluebook.recordings set status = 'ready'`);
    expect((await transcribe(OWNER, 1)).ok).toBe(true);
  });
});
