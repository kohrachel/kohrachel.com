// Bluebook's audio files, in a private Cloudflare R2 bucket reached through R2's S3-compatible API.

import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const UPLOAD_LINK_SECONDS = 10 * 60;
const PLAY_LINK_SECONDS = 60 * 60;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

// Lazily create the client so importing this module never throws at build time.
let _client: S3Client | null = null;
function client() {
  if (_client) return _client;
  _client = new S3Client({
    region: "auto",
    endpoint: `https://${requireEnv("CLOUDFLARE_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    },
    // Puts the bucket in the path, so one hostname serves every bucket.
    forcePathStyle: true,
    // Keeps checksums out of signed links, where they would describe an empty body.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return _client;
}

const object = (key: string) => ({
  Bucket: requireEnv("R2_AUDIO_BUCKET"),
  Key: key,
});

/** A link the browser can PUT one file to, if it sends this Content-Type. */
export async function createAudioUploadUrl(
  key: string,
  contentType: string,
): Promise<string> {
  return getSignedUrl(
    client(),
    new PutObjectCommand({ ...object(key), ContentType: contentType }),
    {
      expiresIn: UPLOAD_LINK_SECONDS,
      signableHeaders: new Set(["content-type"]),
    },
  );
}

/** A link the browser can play the file from. */
export async function createAudioPlayUrl(key: string): Promise<string> {
  return getSignedUrl(client(), new GetObjectCommand(object(key)), {
    expiresIn: PLAY_LINK_SECONDS,
  });
}

/** The file's bytes. */
export async function readAudio(key: string): Promise<Uint8Array> {
  const { Body } = await client().send(new GetObjectCommand(object(key)));
  if (!Body) throw new Error(`No audio at ${key}`);
  return Body.transformToByteArray();
}

/** The file's size in bytes, or null if it doesn't exist. */
export async function audioSize(key: string): Promise<number | null> {
  try {
    const head = await client().send(new HeadObjectCommand(object(key)));
    return head.ContentLength ?? 0;
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      .$metadata?.httpStatusCode;
    if (status === 404) return null;
    throw error;
  }
}

/** Removes the file. No-op if it doesn't exist. */
export async function deleteAudio(key: string): Promise<void> {
  await client().send(new DeleteObjectCommand(object(key)));
}
