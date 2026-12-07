"use client";

import { useActionState } from "react";
import { saveTripNote, setTripPublic } from "@/app/app/trips/actions";
import { NOTE_MAX } from "@/lib/trips";

/** Public switch and note for one trip in the list. */
export function TripControls({ id, isPublic, note }: { id: string; isPublic: boolean; note: string | null }) {
  const [publicResult, publicAction, publicPending] = useActionState(setTripPublic, null);
  const [noteResult, noteAction, notePending] = useActionState(saveTripNote, null);

  return (
    <div className="flex flex-wrap items-start gap-2">
      <form action={publicAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="public" value={isPublic ? "false" : "true"} />
        <button
          type="submit"
          role="switch"
          aria-checked={isPublic}
          disabled={publicPending}
          title={isPublic ? "Shown on the public site, without the first and last 150 m" : "Only you can see this trip"}
          className={`min-h-9 border-2 border-ink px-2.5 text-xs font-semibold disabled:opacity-60 ${
            isPublic ? "bg-mint" : "bg-white/60 hover:bg-sun/40"
          }`}
        >
          {publicPending ? "Saving…" : isPublic ? "Public" : "Private"}
        </button>
      </form>
      <form action={noteAction} className="flex min-w-48 flex-1 gap-1.5">
        <input type="hidden" name="id" value={id} />
        <label className="sr-only" htmlFor={`note-${id}`}>
          Note
        </label>
        <input
          id={`note-${id}`}
          name="note"
          defaultValue={note ?? ""}
          maxLength={NOTE_MAX}
          placeholder="Add a note"
          className="min-h-9 min-w-0 flex-1 border-2 border-ink bg-white px-2 text-sm"
        />
        <button
          type="submit"
          disabled={notePending}
          className="min-h-9 border-2 border-ink bg-sun px-2.5 text-xs font-semibold hover:bg-cream disabled:opacity-60"
        >
          {notePending ? "…" : "Save"}
        </button>
      </form>
      {[publicResult, noteResult].map((result, index) =>
        result ? (
          <p key={index} className={`w-full text-xs ${result.ok ? "text-field" : "text-[#9f1d1d]"}`} role="status">
            {result.message}
          </p>
        ) : null,
      )}
    </div>
  );
}
