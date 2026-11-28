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

export function AddRobotForm() {
  const [result, action, pending] = useActionState(claimRobot, null);
  return (
    <form action={action} className="border-2 border-ink bg-cream p-4">
      <h2 className="font-display text-xl font-semibold">Add robot</h2>
      <p className="mt-1 text-sm">The phone shows a 6-character code for 15 minutes.</p>
      <label htmlFor="code" className="mt-3 block text-sm font-semibold">
        Pairing code
      </label>
      <input
        key={result?.ok ? "cleared" : "code"}
        id="code"
        name="code"
        required
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={12}
        className={`${fieldClass} mt-2 font-display text-2xl tracking-[0.3em] uppercase`}
      />
      <button type="submit" className={`${buttonClass} mt-3`} disabled={pending}>
        {pending ? "Pairing..." : "Pair"}
      </button>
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
