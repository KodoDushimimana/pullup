import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BottomNav, KindTag, Notice } from "@/components/ui";
import { IconChat, IconPlus, IconShield } from "@/components/icons";
import { barDayStart, openState, timeAgo, timeRange } from "@/lib/format";
import type { Bar, Post } from "@/lib/types";
import OpenToggle from "./OpenToggle";
import PhotoUpload from "./PhotoUpload";
import { deletePost, repost } from "./actions";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const { supabase, user } = await getUserAndProfile();
  if (!user) redirect("/login?next=/owner");

  const { data: bar } = await supabase.from("bars").select("*").eq("owner_id", user.id).maybeSingle<Bar>();

  if (!bar) {
    return (
      <>
        <main className="flex flex-1 flex-col gap-5 px-5 py-6">
          <h1 className="font-display text-[26px] font-bold">Put your bar on PullUp</h1>
          <p className="text-sm leading-relaxed text-[#d6d6dc]">
            Tell Kampala when you&apos;re open, post happy hours, deals and DJ flyers, and answer customers&apos; questions. Free during the pilot.
          </p>
          <Notice>
            <div className="flex gap-3">
              <IconShield className="h-5 w-5 shrink-0 text-amber" />
              <span>
                To keep fake listings out, we check every bar before it goes live. You&apos;ll need the <b>owner&apos;s phone number</b>, the{" "}
                <b>business address</b> and your <b>URA TIN</b>. These stay private: only you and the PullUp team can see them.
              </span>
            </div>
          </Notice>
          <Link href="/owner/register" className="btn-primary">Register your bar</Link>
        </main>
        <BottomNav active="owner" />
      </>
    );
  }

  const nowIso = new Date().toISOString();
  const [{ data: livePosts }, { data: recentPosts }, stats] = await Promise.all([
    supabase.from("posts").select("*, comments(count)").eq("bar_id", bar.id).gt("expires_at", nowIso).order("created_at"),
    supabase.from("posts").select("*").eq("bar_id", bar.id).lte("expires_at", nowIso).order("created_at", { ascending: false }).limit(3),
    bar.status === "approved" ? supabase.rpc("bar_stats", { b: bar.id }).single<{ views: number; directions: number; contacts: number }>() : Promise.resolve({ data: null }),
  ]);

  const liveIds = (livePosts ?? []).map((p) => p.id);
  const { data: latestComments } = liveIds.length
    ? await supabase
        .from("comments")
        .select("id, body, created_at, post_id, author_id, author:profiles(display_name)")
        .in("post_id", liveIds)
        .neq("author_id", user.id)
        .order("created_at", { ascending: false })
        .limit(3)
    : { data: [] };

  const state = openState(bar.is_open, bar.open_updated_at);
  const s = stats.data;

  return (
    <>
      <header className="flex items-center justify-between px-5 pb-2 pt-5">
        <div className="min-w-0">
          <p className="text-[13px] text-muted">Your bar</p>
          <h1 className="truncate font-display text-2xl font-bold">{bar.name}</h1>
        </div>
        <Link href={`/bars/${bar.id}`} className="btn-ghost shrink-0">View as customer</Link>
      </header>
      <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-3">
        {bar.status === "pending" && (
          <Notice tone="warn">
            <b>We&apos;re checking your details.</b> We&apos;ll verify your phone number and TIN, usually within a day. Your bar goes live once approved, and then you can post.
          </Notice>
        )}
        {bar.status === "rejected" && (
          <Notice tone="error">
            <b>Your registration wasn&apos;t approved.</b> {bar.review_note ?? "Contact the PullUp team for details."}
          </Notice>
        )}
        {bar.status === "suspended" && (
          <Notice tone="error">
            <b>Your bar is suspended</b> and hidden from customers. {bar.review_note ?? ""}
          </Notice>
        )}

        {bar.status === "approved" && (
          <>
            <OpenToggle initialOpen={state === "open"} stale={state === "unknown"} updatedAgo={bar.open_updated_at ? timeAgo(bar.open_updated_at) : null} />

            <div className="grid grid-cols-3 gap-2">
              {[
                [s?.views ?? 0, "Views today"],
                [s?.directions ?? 0, "Directions"],
                [s?.contacts ?? 0, "Calls / chats"],
              ].map(([n, label]) => (
                <div key={label} className="rounded-2xl border border-line bg-surface p-3">
                  <div className="font-display text-[22px] font-bold">{n}</div>
                  <div className="mt-0.5 text-xs text-muted">{label}</div>
                </div>
              ))}
            </div>
            <p className="-mt-2 text-[11px] text-faint">Counted since 6 AM today.</p>

            {(latestComments ?? []).length > 0 && (
              <section className="flex flex-col gap-2">
                <h2 className="section-label">Latest comments</h2>
                {(latestComments as unknown as { id: string; body: string; created_at: string; post_id: string; author: { display_name: string | null } | null }[]).map((c) => (
                  <Link key={c.id} href={`/posts/${c.post_id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet/20 text-violet"><IconChat /></span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-semibold">{c.author?.display_name ?? "Someone"} · {timeAgo(c.created_at)}</span>
                      <span className="truncate text-[13px] text-muted">&ldquo;{c.body}&rdquo; · Reply as the bar</span>
                    </span>
                  </Link>
                ))}
              </section>
            )}

            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h2 className="section-label">Today&apos;s posts</h2>
                <span className="text-xs text-faint">Clear automatically at 6 AM</span>
              </div>
              {(livePosts ?? []).length === 0 && <p className="text-sm text-muted">Nothing posted today. Customers see bars with posts first.</p>}
              {((livePosts ?? []) as (Post & { comments: { count: number }[] })[]).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3.5">
                  <Link href={`/posts/${p.id}`} className="flex min-w-0 flex-col gap-0.5">
                    <KindTag kind={p.kind} suffix={timeRange(p.start_time, p.end_time)} />
                    <span className="truncate text-[15px] font-semibold">{p.title}</span>
                    <span className="text-xs text-muted">{p.flyer_path ? "With flyer · " : ""}{p.comments?.[0]?.count ?? 0} comments</span>
                  </Link>
                  <form action={deletePost.bind(null, p.id)}>
                    <button className="btn-ghost text-danger" aria-label={`Remove ${p.title}`}>Remove</button>
                  </form>
                </div>
              ))}
            </section>

            {(recentPosts ?? []).length > 0 && (
              <section className="flex flex-col gap-2">
                <h2 className="section-label">Post again</h2>
                {(recentPosts as Post[]).map((p) => (
                  <form key={p.id} action={repost.bind(null, p.id)} className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#3a3a45] p-3.5">
                    <span className="flex min-w-0 flex-col">
                      <KindTag kind={p.kind} />
                      <span className="truncate text-sm">{p.title}</span>
                    </span>
                    <button className="btn-ghost shrink-0">Repost today</button>
                  </form>
                ))}
              </section>
            )}
          </>
        )}

        <PhotoUpload barId={bar.id} hasPhoto={!!bar.photo_path} />
        <p className="text-xs text-faint">Registered {new Date(bar.created_at).toLocaleDateString("en-GB")} · day starts {barDayStart().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })} Kampala time</p>
      </main>
      {bar.status === "approved" && (
        <div className="sticky bottom-[68px] border-t border-line bg-[#141418] px-5 py-3">
          <Link href="/owner/posts/new" className="btn-primary w-full"><IconPlus /> Post today&apos;s update</Link>
        </div>
      )}
      <BottomNav active="owner" />
    </>
  );
}
