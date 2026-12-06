"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function setBarStatus(barId: string, status: "approved" | "rejected" | "suspended" | "pending", form: FormData) {
  const supabase = await createClient();
  const note = String(form.get("note") ?? "").trim() || null;
  await supabase.rpc("admin_set_bar_status", { b: barId, s: status, note });
  revalidatePath("/admin");
}

export async function hideComment(commentId: string, hidden: boolean) {
  const supabase = await createClient();
  await supabase.rpc("set_comment_hidden", { c: commentId, h: hidden });
  revalidatePath("/admin");
}
