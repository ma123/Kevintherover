"use client";

import { useActionState, useState } from "react";
import {
  claimRobot,
  removeRobot,
  renameRobot,
  type ActionResult,
} from "@/app/app/actions";

const fieldClass =
  "w-full border-2 border-ink bg-cream px-3 py-3 text-base text-ink";
const buttonClass =
  "inline-flex items-center justify-center border-2 border-ink bg-sun px-4 py-3 font-display text-sm font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-sun disabled:hover:text-ink";
const quietClass =
  "inline-flex items-center justify-center border-2 border-ink bg-cream px-4 py-3 font-display text-sm font-semibold text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-60";

export type RobotCard = {
  id: string;
  name: string;
  lastSeenAt: string;
  createdAt: string;
};

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function Notice({ result }: { result: ActionResult }) {
  if (!result) return null;
  return (
    <p className="text-sm" role={result.ok ? "status" : "alert"}>
      {result.message}
    </p>
  );
}

function AddRobotForm() {
  const [result, action, pending] = useActionState(claimRobot, null);
  return (
    <form action={action} className="border-2 border-ink bg-cream p-5">
      <h2 className="font-display text-2xl font-semibold">Add robot</h2>
      <p className="mt-2 text-sm leading-relaxed">
        The phone shows a 6-character code for 15 minutes. Letters only from the
        set without I, O, 0, or 1.
      </p>
      <label htmlFor="code" className="mt-4 block text-sm font-semibold">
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
      <div className="mt-3">
        <Notice result={result} />
      </div>
    </form>
  );
}

function RobotCardView({ robot }: { robot: RobotCard }) {
  const [rename, renameAction, renamePending] = useActionState(renameRobot, null);
  const [remove, removeAction, removePending] = useActionState(removeRobot, null);
  const [confirming, setConfirming] = useState(false);
  const pending = renamePending || removePending;

  return (
    <article className="border-2 border-ink bg-cream p-5">
      <h2 className="font-display text-2xl font-semibold">{robot.name}</h2>
      <p className="mt-2 text-sm">Last check-in {formatWhen(robot.lastSeenAt)}</p>
      <p className="text-sm">First seen {formatWhen(robot.createdAt)}</p>
      <form action={renameAction} className="mt-4 space-y-2">
        <input type="hidden" name="id" value={robot.id} />
        <label htmlFor={`name-${robot.id}`} className="block text-sm font-semibold">
          Name
        </label>
        <input
          id={`name-${robot.id}`}
          name="name"
          defaultValue={robot.name}
          maxLength={64}
          required
          className={fieldClass}
        />
        <button type="submit" className={buttonClass} disabled={pending}>
          {renamePending ? "Saving..." : "Save name"}
        </button>
        <Notice result={rename} />
      </form>
      <form action={removeAction} className="mt-4">
        <input type="hidden" name="id" value={robot.id} />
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
          <button
            type="button"
            className={quietClass}
            onClick={() => setConfirming(true)}
          >
            Remove
          </button>
        )}
        <div className="mt-2">
          <Notice result={remove} />
        </div>
      </form>
    </article>
  );
}

export function RobotManager({ robots }: { robots: RobotCard[] }) {
  return (
    <div className="space-y-4">
      <AddRobotForm />
      {robots.length === 0 ? (
        <p className="border-2 border-dashed border-ink p-5 text-lg">
          No robots yet. When a phone shows a code, type it here.
        </p>
      ) : (
        <ul className="space-y-4">
          {robots.map((robot) => (
            <li key={`${robot.id}:${robot.name}`}>
              <RobotCardView robot={robot} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
