import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KindTag, OpenPill } from "@/components/ui";
import { IconBack, IconChat, IconNav, IconPhone } from "@/components/icons";
import { mediaUrl, openState, timeAgo, timeRange, waLink } from "@/lib/format";
import type { Bar, Post } from "@/lib/types";
import Track from "./Track";

export const dynamic = "force-dynamic";

export default async function BarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: bar } = await supabase.from("bars").select("*").eq("id", id).maybeSingle<Bar>();
  if (!bar) notFound();

  const { data: posts } = await supabase
    .from("posts")
    .select("*, comments(count)")
    .eq("bar_id", id)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true });

  const state = openState(bar.is_open, bar.open_updated_at);
  const photo = mediaUrl(bar.photo_path);
  const mapsHref = bar.maps_url ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${bar.name}, ${bar.address}, Kampala`)}`;

  return (
    <main className="flex-1 pb-8">
      {bar.status === "approved" && <Track barId={bar.id} kind="view" />}
      <div className="relative flex h-52 items-center justify-center bg-raised">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={`${bar.name}`} className="h-full w-full object-cover" />
        ) : (
          <span className="font-display text-4xl font-bold text-faint">{bar.name.slice(0, 1)}</span>
        )}
        <Link href="/" aria-label="Back to tonight" className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-ground/80">
          <IconBack />
        </Link>
      </div>

      <div className="flex flex-col gap-5 px-5 pt-5">
        {bar.status !== "approved" && (
          <p className="rounded-xl border border-amber/40 bg-amber/10 p-3 text-sm">Only you can see this page until your bar is approved.</p>
        )}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <OpenPill state={state} />
            {bar.open_updated_at && state !== "unknown" && (
              <span className="text-xs text-muted">Updated {timeAgo(bar.open_updated_at)}</span>
            )}
          </div>
          <h1 className="font-display text-[28px] font-bold tracking-tight">{bar.name}</h1>
          <p className="text-sm text-muted">
            {bar.area} · {bar.address}
          </p>
          {bar.description && <p className="text-sm leading-relaxed text-[#d6d6dc]">{bar.description}</p>}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Track barId={bar.id} kind="directions" href={mapsHref} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-amber text-[13px] font-semibold text-[#141418]">
            <IconNav /> Directions
          </Track>
          {bar.whatsapp ? (
            <Track barId={bar.id} kind="whatsapp" href={waLink(bar.whatsapp)} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-surface text-[13px] font-semibold">
              <IconChat className="h-5 w-5" /> WhatsApp
            </Track>
          ) : (
            <span className="flex h-16 items-center justify-center rounded-2xl border border-line text-xs text-faint">No WhatsApp</span>
          )}
          {bar.contact_phone ? (
            <Track barId={bar.id} kind="call" href={`tel:${bar.contact_phone}`} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-line bg-surface text-[13px] font-semibold">
              <IconPhone /> Call
            </Track>
          ) : (
            <span className="flex h-16 items-center justify-center rounded-2xl border border-line text-xs text-faint">No phone</span>
          )}
        </div>

        <section className="flex flex-col gap-2.5">
          <h2 className="section-label">Today at {bar.name}</h2>
          {(posts ?? []).length === 0 && <p className="text-sm text-muted">No updates posted today yet.</p>}
          {((posts ?? []) as (Post & { comments: { count: number }[] })[]).map((p) => {
            const flyer = mediaUrl(p.flyer_path);
            const count = p.comments?.[0]?.count ?? 0;
            return (
              <Link key={p.id} href={`/posts/${p.id}`} className="flex gap-3 rounded-2xl border border-line bg-surface p-3.5">
                {flyer && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={flyer} alt="" loading="lazy" className="h-28 w-20 shrink-0 rounded-lg object-cover" />
                )}
                <div className="flex min-w-0 flex-col gap-1">
                  <KindTag kind={p.kind} suffix={timeRange(p.start_time, p.end_time)} />
                  <span className="text-base font-semibold">{p.title}</span>
                  {p.details && <span className="text-[13px] text-muted">{p.details}</span>}
                  <span className="mt-auto flex items-center gap-1.5 pt-1 text-[13px] font-semibold">
                    <IconChat /> {count === 0 ? "Ask a question" : `${count} comment${count === 1 ? "" : "s"}`}
                    {flyer && " · View flyer"}
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        {bar.usual_hours && (
          <section className="flex flex-col gap-1.5">
            <h2 className="section-label">Usual hours</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#d6d6dc]">{bar.usual_hours}</p>
          </section>
        )}
      </div>
    </main>
  );
}
