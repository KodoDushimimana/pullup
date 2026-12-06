import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/ui";
import { IconPin } from "@/components/icons";
import FeedList from "./FeedList";
import type { FeedBar } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TonightPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bars")
    .select("id, name, area, is_open, open_updated_at, posts(id, kind, title, start_time, end_time, flyer_path, comments(count))")
    .eq("city", "Kampala")
    .eq("status", "approved")
    .gt("posts.expires_at", new Date().toISOString())
    .order("open_updated_at", { ascending: false, nullsFirst: false });

  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "Africa/Kampala" }).format(new Date());

  return (
    <>
      <header className="flex flex-col gap-3.5 px-5 pb-3 pt-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="font-display text-[26px] font-bold tracking-tight">
            bar<span className="text-amber">hop</span>
          </Link>
          <span className="flex h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-medium">
            <IconPin /> Kampala
          </span>
        </div>
        <div>
          <h1 className="font-display text-[22px] font-semibold">What&apos;s on tonight</h1>
          <p className="mt-1 text-[13px] text-muted">{today} · updated by the bars themselves</p>
        </div>
      </header>
      <main className="flex-1">
        {error ? (
          <p className="px-5 text-sm text-danger">Couldn&apos;t load bars right now. Pull to refresh or try again shortly.</p>
        ) : (
          <FeedList bars={(data ?? []) as unknown as FeedBar[]} />
        )}
      </main>
      <BottomNav active="tonight" />
    </>
  );
}
