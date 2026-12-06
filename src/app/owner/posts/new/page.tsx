import { redirect } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BackHeader } from "@/components/ui";
import PostForm from "./PostForm";

export const metadata = { title: "New post · barhop" };

export default async function NewPostPage() {
  const { supabase, user } = await getUserAndProfile();
  if (!user) redirect("/login?next=/owner/posts/new");
  const { data: bar } = await supabase.from("bars").select("id, status").eq("owner_id", user.id).maybeSingle();
  if (!bar || bar.status !== "approved") redirect("/owner");
  return (
    <>
      <BackHeader href="/owner" title="New post for today" subtitle="Goes live instantly · removed at 6 AM" />
      <PostForm barId={bar.id} />
    </>
  );
}
