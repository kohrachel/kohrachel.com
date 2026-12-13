// Sends one audio file to Cloudflare Workers AI and reports what comes back.
// It answers the open questions in the audio build plan: which request
// encoding each model accepts, how large a file it takes, how fast it runs,
// and whether speaker labels are returned.
//   bun run scripts/transcribe-spike.ts <audio-file> [--model whisper|nova|both]
// Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN in .env.local.
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";

const USAGE =
  "Usage: bun run scripts/transcribe-spike.ts <audio-file> [--model whisper|nova|both]";

const MODELS = {
  whisper: "@cf/openai/whisper-large-v3-turbo",
  nova: "@cf/deepgram/nova-3",
} as const;
type ModelKey = keyof typeof MODELS;

const CONTENT_TYPES: Record<string, string> = {
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".wav": "audio/wav",
  ".flac": "audio/flac",
};

// One way of encoding the request. The docs do not say which the REST API
// accepts for each model, so each model tries its list in order.
type Attempt = {
  label: string;
  query?: Record<string, string>;
  headers: Record<string, string>;
  body: (audio: Buffer, contentType: string) => BodyInit;
};

const jsonHeaders = { "Content-Type": "application/json" };

const ATTEMPTS: Record<ModelKey, Attempt[]> = {
  whisper: [
    {
      label: "JSON, audio as a base64 string",
      headers: jsonHeaders,
      body: (audio) => JSON.stringify({ audio: audio.toString("base64") }),
    },
    {
      label: "raw audio bytes",
      headers: {},
      body: (audio) => new Uint8Array(audio),
    },
  ],
  nova: [
    {
      label: "JSON, audio as { body: base64, contentType }",
      headers: jsonHeaders,
      body: (audio, contentType) =>
        JSON.stringify({
          audio: { body: audio.toString("base64"), contentType },
          diarize: true,
          punctuate: true,
          smart_format: true,
        }),
    },
    {
      label: "raw audio bytes, options in the query string",
      query: { diarize: "true", punctuate: "true", smart_format: "true" },
      headers: {},
      body: (audio) => new Uint8Array(audio),
    },
  ],
};

function readArgs() {
  try {
    return parseArgs({
      options: { model: { type: "string", default: "both" } },
      allowPositionals: true,
    });
  } catch (error) {
    console.error(`${(error as Error).message}\n${USAGE}`);
    process.exit(1);
  }
}

// Collects every `speaker` value found anywhere in the response.
function findSpeakers(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((item) => findSpeakers(item, found));
  } else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, child]) => {
      if (key === "speaker" && child !== null && child !== undefined) {
        found.add(String(child));
      }
      findSpeakers(child, found);
    });
  }
  return found;
}

// Finds the first long string in the response, which is the transcript text.
function findText(value: unknown): string | undefined {
  if (typeof value === "string") return value.length > 20 ? value : undefined;
  if (Array.isArray(value)) {
    return value.map(findText).find((text) => text !== undefined);
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const direct = ["text", "transcript"]
      .map((key) => record[key])
      .find((text) => typeof text === "string" && text.length > 0);
    if (typeof direct === "string") return direct;
    return Object.values(record)
      .map(findText)
      .find((text) => text !== undefined);
  }
  return undefined;
}

async function runAttempt(
  model: ModelKey,
  attempt: Attempt,
  audio: Buffer,
  contentType: string,
  file: string,
) {
  const url = new URL(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODELS[model]}`,
  );
  Object.entries(attempt.query ?? {}).forEach(([key, value]) =>
    url.searchParams.set(key, value),
  );

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(attempt.headers["Content-Type"]
      ? attempt.headers
      : { "Content-Type": contentType }),
  };
  const body = attempt.body(audio, contentType);
  const requestBytes =
    typeof body === "string" ? Buffer.byteLength(body) : audio.byteLength;

  console.log(`\n[${model}] ${attempt.label}`);
  console.log(`  request size: ${(requestBytes / 1024 / 1024).toFixed(2)} MB`);

  const started = performance.now();
  const response = await fetch(url, { method: "POST", headers, body });
  const raw = await response.text();
  const seconds = (performance.now() - started) / 1000;
  console.log(`  status: ${response.status} in ${seconds.toFixed(1)} s`);

  const parsed = (() => {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  })();

  if (!response.ok || !parsed || parsed.success === false) {
    console.log(`  failed: ${raw.slice(0, 500)}`);
    return false;
  }

  const result = (parsed.result ?? parsed) as Record<string, unknown>;
  const speakers = findSpeakers(result);
  const text = findText(result);
  const output = join(
    tmpdir(),
    `transcribe-spike-${model}-${basename(file)}.json`,
  );
  await writeFile(output, JSON.stringify(parsed, null, 2));

  console.log(`  result keys: ${Object.keys(result).join(", ")}`);
  console.log(
    `  speakers: ${speakers.size > 0 ? [...speakers].sort().join(", ") : "none returned"}`,
  );
  console.log(`  text starts: ${text ? text.slice(0, 200) : "(no text found)"}`);
  console.log(`  full response saved to ${output}`);
  return true;
}

const { values, positionals } = readArgs();
const file = positionals[0];
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_AI_TOKEN;

if (!file) {
  console.error(USAGE);
  process.exit(1);
}
if (!accountId || !token) {
  console.error(
    "Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN in .env.local first.",
  );
  process.exit(1);
}

const chosen = values.model;
const models: ModelKey[] =
  chosen === "both"
    ? ["whisper", "nova"]
    : chosen === "whisper" || chosen === "nova"
      ? [chosen]
      : [];
if (models.length === 0) {
  console.error(`Unknown model "${chosen}".\n${USAGE}`);
  process.exit(1);
}

const contentType = CONTENT_TYPES[extname(file).toLowerCase()];
if (!contentType) {
  console.error(
    `Unknown audio type "${extname(file)}". Known: ${Object.keys(CONTENT_TYPES).join(" ")}`,
  );
  process.exit(1);
}

const audio = await readFile(file);
console.log(
  `${basename(file)}: ${(audio.byteLength / 1024 / 1024).toFixed(2)} MB, ${contentType}`,
);

// Tries each encoding for a model and stops at the first one that works.
async function tryModel(model: ModelKey) {
  for (const attempt of ATTEMPTS[model]) {
    if (await runAttempt(model, attempt, audio, contentType, file)) return true;
  }
  return false;
}

for (const model of models) {
  if (!(await tryModel(model))) console.log(`\n[${model}] no encoding worked.`);
}
