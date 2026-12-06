"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { IconSend } from "@/components/icons";
import { timeAgo } from "@/lib/format";

export type CommentRow = {
  id: string;
  parent_id: string | null;
  author_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
  author: { display_name: string | null } | null;
};

type Viewer = { id: string; name: string | null } | null;

export default function Comments({
  postId, barOwnerId, live, initial, viewer,
}: { postId: string; barOwnerId: string; live: boolean; initial: CommentRow[]; viewer: Viewer }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const isOwner = viewer?.id === barOwnerId;
  const next = encodeURIComponent(`/posts/${postId}`);

  const threads = useMemo(() => {
    const top = initial.filter((c) => !c.parent_id);
    return top.map((t) => ({ ...t, replies: initial.filter((c) => c.parent_id === t.id) }));
  }, [initial]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !viewer) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from("comments")
      .insert({ post_id: postId, author_id: viewer.id, body, parent_id: replyTo?.id ?? null });
    setBusy(false);
    if (error) return setError("Couldn't post your comment. Please try again.");
    setDraft("");
    setReplyTo(null);
    router.refresh();
  }

  async function setHidden(c: CommentRow, hidden: boolean) {
    const { error } = await supabase.rpc("set_comment_hidden", { c: c.id, h: hidden });
    if (error) return setError("Couldn't update that comment.");
    router.refresh();
  }

  async function remove(c: CommentRow) {
    if (!confirm("Delete your comment?")) return;
    const { error } = await supabase.from("comments").delete().eq("id", c.id);
    if (error) return setError("Couldn't delete that comment.");
    router.refresh();
  }

  async function report(c: CommentRow) {
    if (!viewer) return router.push(`/login?next=${next}`);
    await supabase.from("comment_reports").insert({ comment_id: c.id, reporter_id: viewer.id });
    setReported((s) => new Set(s).add(c.id));
  }

  const count = initial.filter((c) => !c.hidden).length;

  const renderComment = (c: CommentRow, isReply: boolean) => {
    const isBar = c.author_id === barOwnerId;
    const name = c.author?.display_name ?? "Someone";
    return (
      <div key={c.id} data-comment className={`flex gap-2.5 ${isReply ? "ml-10 border-l-2 border-line pl-3" : ""} ${c.hidden ? "opacity-50" : ""}`}>
        <span
          aria-hidden="true"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${isBar ? "bg-amber text-[#141418]" : "bg-line"}`}
        >
          {name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
            <span className="font-semibold">{name}</span>
            {isBar && <span className="rounded-md bg-amber px-1.5 py-0.5 text-[10px] font-bold text-[#141418]">BAR</span>}
            <span className="text-faint">{timeAgo(c.created_at)}</span>
            {c.hidden && <span className="text-faint">· hidden</span>}
          </div>
          <p className="whitespace-pre-wrap break-words text-sm leading-snug">{c.body}</p>
          <div className="-ml-2.5 flex flex-wrap">
            {live && (
              <button onClick={() => (viewer ? setReplyTo(isReply ? threads.find((t) => t.id === c.parent_id) ?? c : c) : router.push(`/login?next=${next}`))} className="h-9 px-2.5 text-[13px] font-semibold text-muted">
                Reply
              </button>
            )}
            {isOwner && (
              <button onClick={() => setHidden(c, !c.hidden)} className="h-9 px-2.5 text-[13px] text-muted">
                {c.hidden ? "Show" : "Hide"}
              </button>
            )}
            {viewer?.id === c.author_id ? (
              <button onClick={() => remove(c)} className="h-9 px-2.5 text-[13px] text-faint">Delete</button>
            ) : (
              <button onClick={() => report(c)} disabled={reported.has(c.id)} className="h-9 px-2.5 text-[13px] text-faint">
                {reported.has(c.id) ? "Reported" : "Report"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="flex flex-1 flex-col gap-4">
      <h2 className="section-label">{count} {count === 1 ? "comment" : "comments"}</h2>
      {threads.length === 0 && <p className="text-sm text-muted">No comments yet. Ask the bar a question or say you&apos;re coming.</p>}
      {threads.map((t) => (
        <div key={t.id} className="flex flex-col gap-2.5">
          {renderComment(t, false)}
          {t.replies.map((r) => renderComment(r, true))}
        </div>
      ))}

      <div className="sticky bottom-0 -mx-4 mt-auto border-t border-line bg-[#141418] px-4 pb-5 pt-2.5">
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        {!live ? (
          <p className="text-sm text-muted">This post has ended, so comments are closed.</p>
        ) : !viewer ? (
          <Link href={`/login?next=${next}`} className="btn-primary w-full">Sign in to comment</Link>
        ) : !viewer.name ? (
          <Link href={`/account?next=${next}`} className="btn-primary w-full">Add your name to comment</Link>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-2">
            {replyTo && (
              <div className="flex items-center justify-between text-[13px] text-muted">
                <span>
                  Replying to <b className="text-ink">{replyTo.author?.display_name ?? "comment"}</b>
                </span>
                <button type="button" onClick={() => setReplyTo(null)} className="h-8 font-semibold">Cancel</button>
              </div>
            )}
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="comment">Write a comment</label>
              <input
                id="comment"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={500}
                placeholder={isOwner ? "Reply as the bar…" : "Ask the bar or chat with others…"}
                className="h-12 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-[15px] outline-none focus:border-amber"
              />
              <button type="submit" disabled={busy || !draft.trim()} aria-label="Post comment" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber text-[#141418] disabled:opacity-50">
                <IconSend />
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
