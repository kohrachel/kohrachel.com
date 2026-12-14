import { describe, expect, test } from "bun:test";

// Signing a link is local work, so placeholder credentials are enough when
// the real ones aren't set.
process.env.CLOUDFLARE_ACCOUNT_ID ??= "0123456789abcdef0123456789abcdef";
process.env.R2_ACCESS_KEY_ID ??= "placeholder-key-id";
process.env.R2_SECRET_ACCESS_KEY ??= "placeholder-secret";
process.env.R2_AUDIO_BUCKET ??= "bucket-for-tests";

const { audioSize, createAudioUploadUrl, deleteAudio } = await import("./r2");

describe("an audio upload link", () => {
  test("puts the bucket in the path and signs the content type", async () => {
    const link = new URL(await createAudioUploadUrl("a/b.webm", "audio/webm"));
    expect(link.host).toBe(
      `${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    );
    expect(link.pathname).toBe(`/${process.env.R2_AUDIO_BUCKET}/a/b.webm`);
    expect(link.searchParams.get("X-Amz-SignedHeaders")).toBe(
      "content-type;host",
    );
    expect(link.searchParams.get("X-Amz-Expires")).toBe("600");
  });

  test("carries no checksum of an empty body", async () => {
    const link = new URL(await createAudioUploadUrl("a.webm", "audio/webm"));
    const names = [...link.searchParams.keys()];
    expect(names.filter((name) => /checksum/i.test(name))).toEqual([]);
  });
});

// Talks to the real bucket in R2_AUDIO_BUCKET. Off unless R2_LIVE_TEST is set:
//   R2_LIVE_TEST=1 bun test src/services/storage/r2.test.ts
describe.skipIf(!process.env.R2_LIVE_TEST)("the real audio bucket", () => {
  const key = `tests/${crypto.randomUUID()}.webm`;
  const bytes = new TextEncoder().encode("r2 live test");
  const put = async (contentType: string) =>
    fetch(await createAudioUploadUrl(key, "audio/webm"), {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: bytes,
    });

  test("takes an upload only with the signed content type", async () => {
    expect((await put("text/plain")).status).toBe(403);
    expect(await audioSize(key)).toBeNull();
    expect((await put("audio/webm")).status).toBe(200);
    expect(await audioSize(key)).toBe(bytes.byteLength);
  });

  test("lets a page on localhost upload", async () => {
    const response = await fetch(
      await createAudioUploadUrl(key, "audio/webm"),
      {
        method: "OPTIONS",
        headers: {
          Origin: "http://localhost:3000",
          "Access-Control-Request-Method": "PUT",
          "Access-Control-Request-Headers": "content-type",
        },
      },
    );
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:3000",
    );
  });

  test("deletes the file", async () => {
    await deleteAudio(key);
    expect(await audioSize(key)).toBeNull();
  });
});
