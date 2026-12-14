"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import "./recording.css";

/** Longer transcripts fold to a few lines, with a button to show the rest. */
const FOLD_OVER_CHARS = 280;

/**
 * A saved recording's words. `text` is null until it's transcribed, which
 * starts here by posting to `transcribeUrl`.
 */
export function Transcript({
  text,
  transcribeUrl,
}: {
  text: string | null;
  transcribeUrl: string;
}) {
  if (text === null) return <Transcribing url={transcribeUrl} />;
  if (text === "") {
    return (
      <p className="bb-transcript bb-transcript--quiet">No words heard.</p>
    );
  }
  return <TranscriptText text={text} />;
}

function TranscriptText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const folds = text.length > FOLD_OVER_CHARS;
  return (
    <div className="bb-transcript">
      <p className="bb-transcript__text" data-folded={folds && !open}>
        {text}
      </p>
      {folds && (
        <button
          type="button"
          className="bb-rec__link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Show less" : "Show all"}
        </button>
      )}
    </div>
  );
}

function Transcribing({ url }: { url: string }) {
  const { failed, retry } = useTranscribe(url);
  if (!failed) {
    return <p className="bb-transcript bb-transcript--quiet">Transcribing…</p>;
  }
  return (
    <p className="bb-transcript bb-transcript--quiet">
      Couldn’t transcribe this.{" "}
      <button type="button" className="bb-rec__link" onClick={retry}>
        Try again
      </button>
    </p>
  );
}

/** Transcribes once on arrival, then reloads the page's data to show the words. */
function useTranscribe(url: string) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  async function transcribe() {
    const ok = await fetch(url, { method: "POST" }).then(
      (response) => response.ok,
      () => false,
    );
    if (ok) router.refresh();
    else setFailed(true);
  }
  const start = useEffectEvent(transcribe);

  useEffect(() => {
    // Development mounts twice; one request is enough.
    if (started.current) return;
    started.current = true;
    void start();
  }, []);

  function retry() {
    setFailed(false);
    void transcribe();
  }

  return { failed, retry };
}
