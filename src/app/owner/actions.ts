"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KAMPALA_AREAS } from "@/lib/areas";
import { normaliseUgPhone } from "@/lib/format";

export type FormState = { error?: string; fields?: Record<string, string> } | null;

export async function registerBar(_: FormState, form: FormData): Promise<FormState> {
  const f = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v).trim()]));
  const fail = (error: string) => ({ error, fields: f });

  if (f.name.length < 2 || f.name.length > 60) return fail("Enter your bar's name (2–60 characters).");
  if (!KAMPALA_AREAS.includes(f.area)) return fail("Pick the area your bar is in.");
  if (f.address.length < 5) return fail("Enter the street address customers should go to.");
  const ownerPhone = normaliseUgPhone(f.owner_phone);
  if (!ownerPhone) return fail("Enter a valid Ugandan phone number for the owner, e.g. 0772 123456.");
  if (f.business_address.length < 5) return fail("Enter the registered business address.");
  if (!/^\d{10}$/.test(f.tin.replace(/\s/g, ""))) return fail("Your URA TIN should be 10 digits.");
  const contact = f.contact_phone ? normaliseUgPhone(f.contact_phone) : null;
  if (f.contact_phone && !contact) return fail("The public phone number doesn't look right.");
  const whatsapp = f.whatsapp ? normaliseUgPhone(f.whatsapp) : null;
  if (f.whatsapp && !whatsapp) return fail("The WhatsApp number doesn't look right.");
  if (f.maps_url && !/^https:\/\//i.test(f.maps_url)) return fail("The Google Maps link should start with https://");
  if (f.agree !== "on") return fail("Please confirm the details are true.");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/owner/register");

  const { error } = await supabase.rpc("register_bar", {
    p_name: f.name, p_area: f.area, p_address: f.address, p_contact_phone: contact ?? "",
    p_whatsapp: whatsapp ?? "", p_maps_url: f.maps_url, p_description: f.description,
    p_usual_hours: f.usual_hours, p_owner_phone: ownerPhone, p_business_address: f.business_address,
    p_tin: f.tin.replace(/\s/g, ""),
  });
  if (error) {
    if (error.message.includes("already registered")) return fail("You've already registered a bar with this account.");
    return fail("Couldn't submit your registration. Please check the details and try again.");
  }
  revalidatePath("/owner");
  redirect("/owner");
}

async function ownedBarId() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/owner");
  const { data } = await supabase.from("bars").select("id").eq("owner_id", user.id).maybeSingle();
  return { supabase, barId: data?.id as string | undefined };
}

export async function setOpen(open: boolean) {
  const { supabase, barId } = await ownedBarId();
  if (!barId) return { error: "No bar found." };
  const { error } = await supabase.from("bars").update({ is_open: open }).eq("id", barId);
  if (error) return { error: "Couldn't update. Please try again." };
  revalidatePath("/", "layout");
  return {};
}

export async function setPhoto(path: string) {
  const { supabase, barId } = await ownedBarId();
  if (!barId || !path.startsWith(`${barId}/`)) return { error: "Not allowed." };
  const { error } = await supabase.from("bars").update({ photo_path: path }).eq("id", barId);
  if (error) return { error: "Couldn't save the photo." };
  revalidatePath("/", "layout");
  return {};
}

export async function createPost(input: {
  kind: string; title: string; details: string; start_time: string; end_time: string; flyer_path: string | null;
}) {
  const { supabase, barId } = await ownedBarId();
  if (!barId) return { error: "No bar found." };
  if (!["happy_hour", "event", "deal"].includes(input.kind)) return { error: "Pick a post type." };
  const title = input.title.trim();
  if (title.length < 2 || title.length > 80) return { error: "Write a headline (2–80 characters)." };
  if (input.flyer_path && !input.flyer_path.startsWith(`${barId}/`)) return { error: "Not allowed." };
  const time = (t: string) => (/^\d{2}:\d{2}$/.test(t) ? t : null);
  const { error } = await supabase.from("posts").insert({
    bar_id: barId,
    kind: input.kind,
    title,
    details: input.details.trim() || null,
    start_time: time(input.start_time),
    end_time: time(input.end_time),
    flyer_path: input.flyer_path,
  });
  if (error) return { error: "Couldn't publish. Your bar must be approved before posting." };
  revalidatePath("/", "layout");
  return {};
}

export async function deletePost(postId: string) {
  const { supabase } = await ownedBarId();
  await supabase.from("posts").delete().eq("id", postId);
  revalidatePath("/", "layout");
}

export async function repost(postId: string) {
  const { supabase, barId } = await ownedBarId();
  const { data: p } = await supabase.from("posts").select("*").eq("id", postId).eq("bar_id", barId ?? "").maybeSingle();
  if (!p) return;
  await supabase.from("posts").insert({
    bar_id: p.bar_id, kind: p.kind, title: p.title, details: p.details,
    start_time: p.start_time, end_time: p.end_time, flyer_path: p.flyer_path,
  });
  revalidatePath("/", "layout");
}
