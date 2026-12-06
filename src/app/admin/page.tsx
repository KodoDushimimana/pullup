import Link from "next/link";
import { notFound } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BackHeader } from "@/components/ui";
import { hideComment, setBarStatus } from "./actions";

export const dynamic = "force-dynamic";

type AdminBar = {
  id: string; name: string; area: string; address: string; status: string; review_note: string | null; created_at: string;
  owner_name: string | null; owner_email: string; owner_phone: string | null; business_address: string | null; tin: string | null; tin_other_bars: number;
};
type Reported = { comment_id: string; body: string; hidden: boolean; author_name: string | null; post_id: string; post_title: string; bar_name: string; reports: number };

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber/15 text-amber", approved: "bg-mint/15 text-mint", rejected: "bg-danger/15 text-danger", suspended: "bg-danger/15 text-danger",
};

export default async function AdminPage() {
  const { supabase, profile } = await getUserAndProfile();
  if (!profile?.is_admin) notFound();
  const [{ data: bars }, { data: reported }] = await Promise.all([
    supabase.rpc("admin_bars"),
    supabase.rpc("admin_reported_comments"),
  ]);

  return (
    <>
      <BackHeader href="/account" title="Admin" subtitle="Review bars and reported comments" />
      <main className="flex flex-col gap-6 px-5 py-5">
        <section className="flex flex-col gap-3">
          <h2 className="section-label">Bars ({(bars ?? []).length})</h2>
          {((bars ?? []) as AdminBar[]).map((b) => (
            <div key={b.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/bars/${b.id}`} className="text-base font-semibold underline-offset-2 hover:underline">{b.name}</Link>
                  <p className="text-muted">{b.area} · {b.address}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[b.status]}`}>{b.status}</span>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                <dt className="text-muted">Owner</dt><dd>{b.owner_name ?? "No name"} · {b.owner_email}</dd>
                <dt className="text-muted">Phone</dt><dd><a className="underline" href={`tel:${b.owner_phone}`}>{b.owner_phone}</a></dd>
                <dt className="text-muted">Business</dt><dd>{b.business_address}</dd>
                <dt className="text-muted">TIN</dt>
                <dd>
                  {b.tin}
                  {b.tin_other_bars > 0 && <span className="ml-2 font-semibold text-danger">also used by {b.tin_other_bars} other bar(s)</span>}
                </dd>
                <dt className="text-muted">Applied</dt><dd>{new Date(b.created_at).toLocaleString("en-GB", { timeZone: "Africa/Kampala" })}</dd>
              </dl>
              {b.review_note && <p className="text-[13px] text-muted">Note: {b.review_note}</p>}
              <form className="flex flex-col gap-2">
                <input name="note" placeholder="Note to owner (optional, shown if rejected or suspended)" className="field text-sm" />
                <div className="flex flex-wrap gap-2">
                  {b.status !== "approved" && <button formAction={setBarStatus.bind(null, b.id, "approved")} className="btn-ghost border-mint text-mint">Approve</button>}
                  {b.status === "pending" && <button formAction={setBarStatus.bind(null, b.id, "rejected")} className="btn-ghost text-danger">Reject</button>}
                  {b.status === "approved" && <button formAction={setBarStatus.bind(null, b.id, "suspended")} className="btn-ghost text-danger">Suspend</button>}
                </div>
              </form>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="section-label">Reported comments ({(reported ?? []).length})</h2>
          {(reported ?? []).length === 0 && <p className="text-sm text-muted">Nothing reported.</p>}
          {((reported ?? []) as Reported[]).map((r) => (
            <div key={r.comment_id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 text-sm">
              <p className="text-[13px] text-muted">
                {r.reports} report(s) · {r.author_name ?? "Someone"} on <Link className="underline" href={`/posts/${r.post_id}`}>{r.post_title}</Link> ({r.bar_name})
              </p>
              <p className={r.hidden ? "line-through opacity-60" : ""}>{r.body}</p>
              <form action={hideComment.bind(null, r.comment_id, !r.hidden)}>
                <button className="btn-ghost">{r.hidden ? "Show again" : "Hide comment"}</button>
              </form>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
