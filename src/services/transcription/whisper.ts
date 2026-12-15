// Speech to text, by Whisper on Cloudflare Workers AI.

import "server-only";
import { z } from "zod";

const MODEL = "@cf/openai/whisper-large-v3-turbo";
const TIMEOUT_MS = 280 * 1000;

/** A stretch of speech and when it was said. */
export type SpokenSegment = { startMs: number; endMs: number; text: string };

// Whisper times segments in seconds. Silence comes back with no segments.
const responseSchema = z.object({
  result: z.object({
    segments: z
      .array(z.object({ start: z.number(), end: z.number(), text: z.string() }))
      .default([]),
  }),
});

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

const toMs = (seconds: number) => Math.round(seconds * 1000);

/** The words in an audio file, in order. Throws if Whisper can't be reached or refuses the file. */
export async function transcribe(audio: Uint8Array): Promise<SpokenSegment[]> {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${requireEnv("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("CLOUDFLARE_AI_TOKEN")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio: Buffer.from(audio).toString("base64"),
        // Without it, Whisper invents words for silence.
        vad_filter: true,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) {
    throw new Error(`Whisper answered ${response.status}`);
  }
  const { result } = responseSchema.parse(await response.json());
  return result.segments
    .map(({ start, end, text }) => ({
      startMs: toMs(start),
      endMs: toMs(end),
      text: text.trim(),
    }))
    .filter((segment) => segment.text.length > 0);
}
