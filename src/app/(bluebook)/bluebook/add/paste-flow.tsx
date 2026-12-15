"use client";

import { MagicWand01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  PASTE_MAX_LENGTH,
  type PreviewResult,
} from "@/domain-types/bluebook/add";
import { itemPath } from "@/lib/bluebook/item-path";
import { sizeOf, thumbnailFrame } from "@/lib/bluebook/thumbnail";
import { previewLink } from "@/server/bluebook/add";
import { Notice } from "../notice";
import { buttonClass, quietButtonClass } from "../styles";
import { SubmitForm, SubmitKeys } from "../submit-form";
import { Thumb } from "../thumb";
import {
  ConfirmForm,
  initialDraft,
  type Draft,
  type Saved,
} from "./confirm-form";
import { platformLabel, PreviewView } from "./preview-view";

/**
 * `basePath` is where bluebook's pages start on this host. `initialText` is a
 * link the page was opened with; it is previewed straight away.
 */
export function PasteFlow({
  basePath,
  initialText = "",
}: {
  basePath: string;
  initialText?: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [draft, setDraft] = useState<Draft>({ title: "", creator: "" });
  const [failed, setFailed] = useState(false);
  // Filling it in by hand, for something without a link.
  const [manual, setManual] = useState(false);
  // Remounts the confirm form for each preview, so it starts from that one.
  const [previewCount, setPreviewCount] = useState(0);
  const [pending, startTransition] = useTransition();
  const saved = useRef(false);

  // Leaving after a save starts the next visit fresh; leaving mid-draft keeps it.
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setText("");
      setResult(null);
      setDraft({ title: "", creator: "" });
      setFailed(false);
      setManual(false);
    },
    [],
  );

  function preview() {
    if (!text.trim() || pending) return;
    startTransition(async () => {
      try {
        const next = await previewLink({ text });
        setResult(next);
        setDraft(next.ok ? initialDraft(next) : { title: "", creator: "" });
        setPreviewCount((count) => count + 1);
        setFailed(false);
        setManual(false);
      } catch {
        setResult(null);
        setFailed(true);
      }
    });
  }

  const previewed = useRef(false);
  const previewInitialText = useEffectEvent(() => {
    if (previewed.current || !initialText) return;
    previewed.current = true;
    preview();
  });
  useEffect(() => previewInitialText(), []);

  function clear() {
    setText("");
    setResult(null);
    setDraft({ title: "", creator: "" });
    setFailed(false);
    setManual(false);
  }

  function fillInByHand() {
    setText("");
    setResult(null);
    setDraft({ title: "", creator: "" });
    setFailed(false);
    setManual(true);
  }

  function onSaved({ address }: Saved) {
    saved.current = true;
    router.push(itemPath(basePath, address));
  }

  const ready = result?.ok && !pending ? result : null;
  const filled = ready?.details ? Object.keys(ready.details.sources).length : 0;
  const details = ready?.details?.details;

  return (
    <div className="bb-add">
      <div className="bb-stack gap-6">
        <section className="bb-autofill">
          <span
            aria-hidden="true"
            className="bb-tape bb-tape--pink bb-tape--corner"
          />
          <h2 className="bb-section-title">Start with a link</h2>
          <p className="bb-autofill__sub">
            Paste a link or share text and bluebook fills in the title, creator,
            date and thumbnail.
          </p>
          <SubmitForm className="bb-stack gap-3" onSubmit={preview}>
            <label htmlFor="paste" className="bb-sr">
              Paste a link or share text
            </label>
            <textarea
              id="paste"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={2}
              maxLength={PASTE_MAX_LENGTH}
              required
              autoFocus={!initialText}
              placeholder="https://…"
              className="bb-input"
            />
            <div className="bb-row">
              <button
                type="submit"
                disabled={pending || !text.trim()}
                className={buttonClass}
              >
                <HugeiconsIcon icon={MagicWand01Icon} strokeWidth={1.8} />
                {pending ? "Filling in…" : "Autofill"}
              </button>
              <SubmitKeys />
              {(text || result || manual) && (
                <button
                  type="button"
                  onClick={clear}
                  disabled={pending}
                  className={quietButtonClass}
                >
                  Clear
                </button>
              )}
              {filled > 0 && ready && (
                <p className="bb-autofill__done" aria-live="polite">
                  <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} />
                  Filled in {filled} {filled === 1 ? "detail" : "details"} from{" "}
                  {platformLabel(ready)}
                </p>
              )}
            </div>
          </SubmitForm>
          {!manual && (
            <p className="bb-autofill__sub">
              No link, like a book or a film you saw?{" "}
              <button
                type="button"
                onClick={fillInByHand}
                disabled={pending}
                className="bb-link cursor-pointer underline"
              >
                Fill it in yourself
              </button>
            </p>
          )}
        </section>

        {failed && (
          <Notice
            kind="error"
            title="Something went wrong. Try again, or check you're still logged in."
          />
        )}
        {result && !pending && (
          <PreviewView result={result} basePath={basePath} />
        )}
        {manual && !pending && (
          <ConfirmForm
            key="manual"
            preview={null}
            onSaved={onSaved}
            onDraftChange={setDraft}
            basePath={basePath}
          />
        )}
        {ready && !manual && (
          <ConfirmForm
            key={previewCount}
            preview={ready}
            onSaved={onSaved}
            onDraftChange={setDraft}
            basePath={basePath}
          />
        )}
      </div>

      <div className="bb-add__side">
        <Polaroid
          thumbnailUrl={details?.thumbnailUrl ?? null}
          size={
            sizeOf(details?.thumbnailWidth, details?.thumbnailHeight) ??
            sizeOf(details?.width, details?.height)
          }
          title={draft.title.trim()}
          meta={[draft.creator.trim(), ready && platformLabel(ready)]
            .filter(Boolean)
            .join(" · ")}
        />
      </div>
    </div>
  );
}

/** How the saved thing will look: its picture and title, pinned up. */
function Polaroid({
  thumbnailUrl,
  size,
  title,
  meta,
}: {
  thumbnailUrl: string | null;
  size: { width: number; height: number } | null;
  title: string;
  meta: string;
}) {
  const frame = thumbnailFrame(size);
  return (
    <figure
      className="bb-polaroid"
      style={
        thumbnailUrl
          ? ({ "--r": frame.ratio } as React.CSSProperties)
          : undefined
      }
    >
      {thumbnailUrl ? (
        <>
          <span
            aria-hidden="true"
            className="bb-tape bb-tape--blue bb-tape--top"
          />
          <div
            className={`bb-polaroid__pic ${frame.crop === "cover" ? "" : `bb-thumb--${frame.crop}`}`}
          >
            <Thumb key={thumbnailUrl} src={thumbnailUrl} />
          </div>
        </>
      ) : (
        <div className="bb-polaroid__pic bb-polaroid__pic--empty">
          The thumbnail shows up here
        </div>
      )}
      <figcaption
        className={`bb-polaroid__cap ${title ? "" : "text-ink-muted"}`}
      >
        {title || "Untitled"}
        {meta && <small>{meta}</small>}
      </figcaption>
    </figure>
  );
}
