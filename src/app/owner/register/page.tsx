import { redirect } from "next/navigation";
import { getUserAndProfile } from "@/lib/supabase/server";
import { BackHeader } from "@/components/ui";
import RegisterForm from "./RegisterForm";

export const metadata = { title: "Register your bar · barhop" };

export default async function RegisterPage() {
  const { supabase, user } = await getUserAndProfile();
  if (!user) redirect("/login?next=/owner/register");
  const { data: bar } = await supabase.from("bars").select("id").eq("owner_id", user.id).maybeSingle();
  if (bar) redirect("/owner");
  return (
    <>
      <BackHeader href="/owner" title="Register your bar" subtitle="Kampala · checked before going live" />
      <RegisterForm />
    </>
  );
}
