"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { KindTag, OpenPill } from "@/components/ui";
import { IconChat } from "@/components/icons";
import { openState, timeRange, type PostKind } from "@/lib/format";
import type { FeedBar } from "@/lib/types";

type Filter = "all" | "open" | PostKind;
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["open", "Open now"],
  ["happy_hour", "Happy hour"],
  ["event", "Events"],
  ["deal", "Deals"],
];
const RANK = { open: 0, unknown: 1, closed: 2 } as const;

export default function FeedList({ bars }: { bars: FeedBar[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(() => {
    const withState = bars.map((b) => ({ ...b, state: openState(b.is_open, b.open_updated_at) }));
    return withState
      .filter((b) =>
        filter === "all" ? true : filter === "open" ? b.state === "open" : b.posts.some((p) => p.kind === filter),
      )
      .sort((a, b) => RANK[a.state] - RANK[b.state] || b.posts.length - a.posts.length);
  }, [bars, filter]);

  return (
    <div className="flex flex-col gap-3 px-5 pb-6">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filter bars">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${
              filter === id ? "border-amber bg-amber text-[#141418]" : "border-line text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="section-label">
        {rows.length} {rows.length === 1 ? "place" : "places"}
      </p>

      {rows.length === 0 && (
        <p className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
          Nothing matches yet tonight. Try another filter, or check back later as bars post their updates.
        </p>
      )}

      {rows.map((b) => (
        <Link
          key={b.id}
          href={`/bars/${b.id}`}
          className={`flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-4 ${b.state === "closed" ? "opacity-60" : ""}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold">{b.name}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{b.area}</p>
            </div>
            <OpenPill state={b.state} />
          </div>
          {b.posts.map((p) => {
            const comments = p.comments?.[0]?.count ?? 0;
            return (
              <div key={p.id} className="flex items-center gap-2.5 rounded-xl bg-raised px-3 py-2.5">
                <KindTag kind={p.kind} />
                <span className="min-w-0 flex-1 text-sm leading-snug">
                  {[timeRange(p.start_time, p.end_time), p.title].filter(Boolean).join(" · ")}
                </span>
                {(p.flyer_path || comments > 0) && (
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
                    {p.flyer_path && "Flyer"}
                    {comments > 0 && (
                      <>
                        <IconChat className="h-3.5 w-3.5" />
                        {comments}
                      </>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </Link>
      ))}
    </div>
  );
}
