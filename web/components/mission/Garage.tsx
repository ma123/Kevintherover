"use client";

import { useActionState, useState } from "react";
import { claimRobot, removeRobot, renameRobot, type ActionResult } from "@/app/app/actions";

const fieldClass = "w-full border-2 border-ink bg-cream px-3 py-3 text-base text-ink";
const buttonClass =
  "inline-flex items-center justify-center border-2 border-ink bg-sun px-4 py-3 font-display text-sm font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60";
const quietClass =
  "inline-flex items-center justify-center border-2 border-ink bg-cream px-4 py-3 font-display text-sm font-semibold text-ink hover:bg-ink hover:text-cream disabled:opacity-60";

function Notice({ result }: { result: ActionResult }) {
  if (!result) return null;
  return (
    <p className="text-sm" role={result.ok ? "status" : "alert"}>
      {result.message}
    </p>
  );
}

/**
 * Pair a phone by the code on its screen. `hero` is the big first-robot version;
 * the default is the compact one under the fleet strip.
 */
export function AddRobotForm({ hero = false, onPaired }: { hero?: boolean; onPaired?: () => void }) {
  const [result, action, pending] = useActionState(async (previous: ActionResult, data: FormData) => {
    const next = await claimRobot(previous, data);
    if (next?.ok) onPaired?.();
    return next;
  }, null);
  const fieldId = hero ? "code-hero" : "code";
  const hintId = `${fieldId}-hint`;
  return (
    <form action={action} className={`border-2 border-ink bg-white/60 ${hero ? "p-5" : "p-4"}`}>
      {hero ? null : (
        <>
          <h2 className="font-display text-xl font-semibold">Add robot</h2>
          <p className="mt-1 text-sm">Open the app on the phone. It shows a 6-character code for 15 minutes.</p>
        </>
      )}
      <label htmlFor={fieldId} className={`block text-sm font-semibold ${hero ? "" : "mt-3"}`}>
        Pairing code
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          key={result?.ok ? "cleared" : "code"}
          id={fieldId}
          name="code"
          required
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={8}
          placeholder="K7M2XP"
          aria-describedby={hintId}
          className={`${fieldClass} min-w-0 flex-1 bg-cream font-display font-semibold uppercase tracking-[0.3em] placeholder:text-ink/30 ${
            hero ? "h-16 text-3xl" : "text-2xl"
          }`}
        />
        <button
          type="submit"
          className={`${buttonClass} ${hero ? "h-16 bg-ink px-8 text-lg text-cream hover:bg-sun hover:text-ink" : ""}`}
          disabled={pending}
        >
          {pending ? "Pairing..." : "Pair"}
        </button>
      </div>
      <p id={hintId} className="mt-2 text-xs text-ink/75">
        Capital letters are added for you. Spaces and dashes are ignored. The code never has I, O, 0, or 1.
      </p>
      <div className="mt-2">
        <Notice result={result} />
      </div>
    </form>
  );
}

export function RobotTools({ id, name }: { id: string; name: string }) {
  const [rename, renameAction, renamePending] = useActionState(renameRobot, null);
  const [remove, removeAction, removePending] = useActionState(removeRobot, null);
  const [confirming, setConfirming] = useState(false);
  const pending = renamePending || removePending;

  return (
    <div className="mt-4 space-y-3 border-t-2 border-ink pt-4">
      <form action={renameAction} className="space-y-2">
        <input type="hidden" name="id" value={id} />
        <label htmlFor={`name-${id}`} className="block text-sm font-semibold">
          Name
        </label>
        <input
          id={`name-${id}`}
          name="name"
          defaultValue={name}
          maxLength={64}
          required
          className={fieldClass}
        />
        <button type="submit" className={buttonClass} disabled={pending}>
          {renamePending ? "Saving..." : "Save name"}
        </button>
        <Notice result={rename} />
      </form>
      <form action={removeAction}>
        <input type="hidden" name="id" value={id} />
        {confirming ? (
          <div className="flex flex-wrap gap-2">
            <p className="w-full text-sm">Remove this robot?</p>
            <button type="submit" className={buttonClass} disabled={pending}>
              {removePending ? "Removing..." : "Confirm remove"}
            </button>
            <button
              type="button"
              className={quietClass}
              onClick={() => setConfirming(false)}
              disabled={pending}
            >
              Keep
            </button>
          </div>
        ) : (
          <button type="button" className={quietClass} onClick={() => setConfirming(true)}>
            Remove
          </button>
        )}
        <div className="mt-2">
          <Notice result={remove} />
        </div>
      </form>
    </div>
  );
}
