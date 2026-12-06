import { notFound } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BackHeader, KindTag } from "@/components/ui";
import { mediaUrl, timeRange } from "@/lib/format";
import type { Bar, Post } from "@/lib/types";
import Comments, { type CommentRow } from "./Comments";

export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await getUserAndProfile();

  const { data: post } = await supabase
    .from("posts")
    .select("*, bar:bars(id, name, area, owner_id)")
    .eq("id", id)
    .maybeSingle<Post & { bar: Pick<Bar, "id" | "name" | "area" | "owner_id"> }>();
  if (!post) notFound();

  const { data: comments } = await supabase
    .from("comments")
    .select("id, parent_id, author_id, body, hidden, created_at, author:profiles(display_name)")
    .eq("post_id", id)
    .order("created_at", { ascending: true });

  const flyer = mediaUrl(post.flyer_path);
  const when = timeRange(post.start_time, post.end_time);
  const live = new Date(post.expires_at) > new Date();

  return (
    <>
      <BackHeader href={`/bars/${post.bar.id}`} title={post.title} subtitle={`${post.bar.name} · ${post.bar.area}`} />
      <main className="flex flex-1 flex-col gap-4 p-4">
        {flyer && (
          <a href={flyer} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flyer} alt={`Flyer: ${post.title}`} className="max-h-[70vh] w-full rounded-2xl bg-raised object-contain" />
            <span className="mt-1.5 block text-xs text-faint">Flyer posted by the bar · tap to view full size</span>
          </a>
        )}
        <div className="flex flex-col gap-1">
          <KindTag kind={post.kind} suffix={when} />
          <h2 className="text-lg font-semibold">{post.title}</h2>
          {post.details && <p className="text-sm leading-relaxed text-[#d6d6dc]">{post.details}</p>}
        </div>
        <Comments
          postId={post.id}
          barOwnerId={post.bar.owner_id}
          live={live}
          initial={(comments ?? []) as unknown as CommentRow[]}
          viewer={user ? { id: user.id, name: profile?.display_name ?? null } : null}
        />
      </main>
    </>
  );
}
