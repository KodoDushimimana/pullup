"use client";

import { useActionState } from "react";
import { saveName } from "./actions";

export default function NameForm({ current, next }: { current: string; next?: string }) {
  const [state, action, pending] = useActionState(saveName, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <label htmlFor="name" className="label">Your name (shown on your comments)</label>
        <input id="name" name="name" defaultValue={current} required minLength={2} maxLength={40} autoComplete="name" placeholder="e.g. Brian K." className="field" />
      </div>
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-mint">Saved.</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Saving…" : current ? "Save name" : "Save and continue"}</button>
    </form>
  );
}
