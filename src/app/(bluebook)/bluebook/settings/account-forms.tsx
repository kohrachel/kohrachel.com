"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import {
  DISPLAY_NAME_MAX,
  PASSWORD_MAX,
  PASSWORD_MIN,
  USERNAME_MAX,
  type UsernameCheck,
} from "@/domain-types/bluebook/auth";
import {
  changePassword,
  checkUsername,
  updateProfile,
} from "@/server/bluebook/auth/actions";
import type { Person } from "../byline";
import { Notice } from "../notice";
import { SignatureSample } from "../signature-sample";

const USERNAME_CHECK_DELAY_MS = 400;

/** Your display name and username, with the signature as it will look. */
export function ProfileForm({ user }: { user: Person & { username: string } }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  const [displayName, setDisplayName] = useState(user.displayName);
  const failed = state && !state.saved ? state : null;

  return (
    <form action={action} className="bb-form">
      <SignatureSample
        person={{ id: user.id, displayName: displayName.trim() || "Your name" }}
      />
      <Field
        label="Display name"
        hint="The name on your entries. Changing it re-signs everything you wrote."
      >
        <input
          name="displayName"
          autoComplete="nickname"
          required
          maxLength={DISPLAY_NAME_MAX}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          className="bb-input"
        />
      </Field>
      <UsernameField
        current={user.username}
        initial={failed?.values?.username ?? user.username}
        saving={pending}
      />
      {failed && <Notice kind="error" title={failed.error} />}
      <div className="bb-row">
        <button
          type="submit"
          disabled={pending}
          className="bb-btn bb-btn--primary"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {state?.saved && !pending && (
          <span className="bb-hint" role="status">
            Saved.
          </span>
        )}
      </div>
    </form>
  );
}

function UsernameField({
  current,
  initial,
  saving,
}: {
  current: string;
  initial: string;
  saving: boolean;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const username = value.trim();
  const check = useUsernameCheck(
    username,
    !saving && username !== "" && username !== current,
  );
  const taken = check && !check.available ? check : null;

  return (
    <div className="bb-field">
      <span className="bb-field__head">
        <label className="bb-label" htmlFor={id}>
          Username
        </label>
        <span
          id={`${id}-check`}
          role="status"
          className={`bb-hint text-right ${taken ? "text-margin-red" : ""}`}
        >
          {taken ? taken.error : check && "Available"}
        </span>
      </span>
      <input
        id={id}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={USERNAME_MAX}
        pattern={"[A-Za-z0-9_\\-]+"}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={taken ? true : undefined}
        aria-describedby={`${id}-check ${id}-hint`}
        className="bb-input"
      />
      <span id={`${id}-hint`} className="bb-hint">
        For signing in. Letters, numbers, _ and -.
      </span>
    </div>
  );
}

/**
 * Whether `username` is free, once typing pauses. Null until there's an
 * answer for exactly this username, and if the check fails: saving checks too.
 */
function useUsernameCheck(
  username: string,
  enabled: boolean,
): UsernameCheck | null {
  const [checked, setChecked] = useState<{
    username: string;
    result: UsernameCheck;
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      startTransition(async () => {
        const result = await checkUsername(username).catch(() => null);
        if (result && !controller.signal.aborted) {
          setChecked({ username, result });
        }
      });
    }, USERNAME_CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [username, enabled]);

  return enabled && checked?.username === username ? checked.result : null;
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  const failed = state && !state.saved ? state : null;

  return (
    <form action={action} className="bb-form">
      <Field label="Current password">
        <input
          type="password"
          name="currentPassword"
          autoComplete="current-password"
          required
          maxLength={PASSWORD_MAX}
          className="bb-input"
        />
      </Field>
      <div className="bb-form__pair">
        <Field
          label="New password"
          hint={`At least ${PASSWORD_MIN} characters.`}
        >
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN}
            maxLength={PASSWORD_MAX}
            className="bb-input"
          />
        </Field>
        <Field label="New password again">
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            maxLength={PASSWORD_MAX}
            className="bb-input"
          />
        </Field>
      </div>
      {failed && <Notice kind="error" title={failed.error} />}
      <div className="bb-row">
        <button
          type="submit"
          disabled={pending}
          className="bb-btn bb-btn--outline"
        >
          {pending ? "Saving…" : "Change password"}
        </button>
        {state?.saved && !pending && (
          <span className="bb-hint" role="status">
            Password changed.
          </span>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="bb-field">
      <span className="bb-field__head">
        <span className="bb-label">{label}</span>
      </span>
      {children}
      {hint && <span className="bb-hint">{hint}</span>}
    </label>
  );
}
