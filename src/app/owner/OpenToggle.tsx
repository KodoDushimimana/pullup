"use client";

import { useState, useTransition } from "react";
import { setOpen } from "./actions";

export default function OpenToggle({ initialOpen, stale, updatedAgo }: { initialOpen: boolean; stale: boolean; updatedAgo: string | null }) {
  const [open, setOpenState] = useState(initialOpen);
  const [isStale, setStale] = useState(stale);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle(next: boolean) {
    const prev = open;
    setOpenState(next);
    setStale(false);
    start(async () => {
      const res = await setOpen(next);
      if (res.error) {
        setOpenState(prev);
        setError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => toggle(isStale ? true : !open)}
        aria-pressed={open && !isStale}
        disabled={pending}
        className={`flex w-full items-center justify-between gap-3 rounded-[20px] p-5 text-left transition-colors ${
          isStale ? "border border-amber/50 bg-surface text-ink" : open ? "bg-mint text-[#0d2a1c]" : "bg-line text-ink"
        }`}
      >
        <span className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Right now you are</span>
          <span className="font-display text-[34px] font-bold leading-none">{isStale ? "Not set today" : open ? "OPEN" : "CLOSED"}</span>
          <span className="text-[13px] opacity-85">
            {isStale ? "Tap to tell customers you're open." : open ? "Customers see you at the top. Tap to close." : "Customers see \"Closed today\". Tap to open."}
          </span>
        </span>
        <span className={`flex h-9 w-16 shrink-0 rounded-full p-1 ${open && !isStale ? "justify-end bg-[#0d2a1c]" : "justify-start bg-ground"}`}>
          <span className={`h-7 w-7 rounded-full ${open && !isStale ? "bg-mint" : "bg-faint"}`} />
        </span>
      </button>
      {isStale && (
        <button onClick={() => toggle(false)} disabled={pending} className="text-sm font-semibold text-muted">We&apos;re closed today</button>
      )}
      {updatedAgo && !isStale && <p className="text-xs text-faint">Last changed {updatedAgo}. Resets each morning at 6 AM.</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
