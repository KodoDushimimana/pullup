import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BottomNav } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import NameForm from "./NameForm";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { user, profile } = await getUserAndProfile();
  if (!user) redirect(`/login?next=${encodeURIComponent("/account" + (next ? `?next=${encodeURIComponent(next)}` : ""))}`);

  return (
    <>
      <main className="flex flex-1 flex-col gap-6 px-5 py-6">
        <h1 className="font-display text-[26px] font-bold">Your account</h1>
        <div className="rounded-2xl border border-line bg-surface p-4 text-sm">
          <p className="text-muted">Signed in as</p>
          <p className="mt-0.5 font-semibold">{user.email}</p>
        </div>
        <NameForm current={profile?.display_name ?? ""} next={next ? safeNext(next) : undefined} />
        {profile?.is_admin && <Link href="/admin" className="btn-ghost">Admin: review bars</Link>}
        <form action={signOut}>
          <button className="btn-ghost w-full">Sign out</button>
        </form>
      </main>
      <BottomNav active="account" />
    </>
  );
}
