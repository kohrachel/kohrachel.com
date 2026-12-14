"use client";

import "./recording.css";
import { Delete02Icon, Refresh01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import type { Clip } from "./clip";
import { RecordedClip } from "./clip-player";
import { Recorder } from "./recorder";

export function RecordButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="bb-btn bb-btn--record">
      <span aria-hidden="true" className="bb-btn--record__dot" />
      <span className="bb-btn--record__label">Record</span>
    </button>
  );
}

/** The recording being made for a new entry. */
export type AudioDraft = ReturnType<typeof useAudioDraft>;

export function useAudioDraft(startRecording: boolean) {
  const [recording, setRecording] = useState(startRecording);
  const [clip, setClip] = useState<Clip | null>(null);
  const [micProblem, setMicProblem] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);

  function record() {
    setClip(null);
    setRecording(true);
  }
  function stopRecording() {
    setMicProblem(false);
    setMinutesLeft(null);
    setRecording(false);
  }
  function finish(next: Clip) {
    setClip(next);
    stopRecording();
  }

  return {
    recording,
    clip,
    micProblem,
    minutesLeft,
    record,
    /** Throws away what is being recorded. */
    discard: stopRecording,
    finish,
    remove: () => setClip(null),
    reportMicProblem: () => setMicProblem(true),
    setMinutesLeft,
  };
}

/** The line beside the field's label, for what the audio is doing. */
export function audioHint({
  recording,
  clip,
  micProblem,
  minutesLeft,
}: AudioDraft) {
  if (recording && micProblem) return "";
  if (recording && minutesLeft) {
    return `${minutesLeft} min left · stops at 2 hours`;
  }
  if (recording) return "Recording. Keep talking.";
  if (clip) return "Optional";
  return "Optional · write, talk, or both";
}

/**
 * One place above the text box that holds Record, then the recorder, then
 * the recorded clip, so nothing moves between them.
 */
export function AudioSlot({ audio }: { audio: AudioDraft }) {
  return (
    <div className="bb-audio-slot">
      <AudioSlotContent audio={audio} />
    </div>
  );
}

function AudioSlotContent({ audio }: { audio: AudioDraft }) {
  if (audio.recording) {
    return (
      <Recorder
        onDone={audio.finish}
        onDiscard={audio.discard}
        onProblem={audio.reportMicProblem}
        onMinutesLeft={audio.setMinutesLeft}
      />
    );
  }
  if (!audio.clip) return <RecordButton onClick={audio.record} />;
  return (
    <RecordedClip
      clip={audio.clip}
      tools={
        <>
          <IconButton
            label="Record again"
            icon={Refresh01Icon}
            onClick={audio.record}
          />
          <IconButton
            label="Remove recording"
            icon={Delete02Icon}
            onClick={audio.remove}
          />
        </>
      }
    />
  );
}

function IconButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: typeof Delete02Icon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="bb-clip__icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <HugeiconsIcon icon={icon} strokeWidth={1.8} />
    </button>
  );
}
