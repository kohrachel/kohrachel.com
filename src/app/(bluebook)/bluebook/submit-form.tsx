"use client";

import type { ComponentProps } from "react";

export function SubmitForm({
  onSubmit,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit" | "onKeyDownCapture"> & {
  onSubmit: () => void;
}) {
  return (
    <form
      {...props}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      // On the way down, so the editor doesn't add a line break first.
      onKeyDownCapture={(event) => {
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
        if (event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        const form = event.currentTarget;
        const button = form.querySelector<HTMLButtonElement>(
          'button[type="submit"]',
        );
        if (button && !button.disabled) form.requestSubmit(button);
      }}
    />
  );
}

/** The keys for `SubmitForm`, to show beside its submit button. */
export function SubmitKeys() {
  return (
    <span className="bb-kbd">
      <kbd>⌘</kbd> <kbd>Enter</kbd>
    </span>
  );
}
