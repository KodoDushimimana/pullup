// Local demo data. Run with: npm run seed (needs the local Supabase stack running).
// Creates made-up bars, posts and comments. Never run this against your live project.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const status = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8" }));
const url = status.API_URL;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed a non-local project");
const admin = createClient(url, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function user(email, name) {
  const { data: list } = await admin.auth.admin.listUsers();
  const found = list.users.find((u) => u.email === email);
  if (found) return found.id;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  return data.user.id;
}

const ids = {
  admin: await user("admin@example.com", "PullUp Admin"),
  mango: await user("mango@example.com", "Mango Yard Manager"),
  social: await user("social@example.com", "Kisementi Social"),
  river: await user("river@example.com", "Riverside Lounge"),
  cellar: await user("cellar@example.com", "Cellar 44"),
  pending: await user("newbar@example.com", "New Bar Owner"),
  brian: await user("brian@example.com", "Brian K."),
  aisha: await user("aisha@example.com", "Aisha N."),
};
await admin.from("profiles").update({ is_admin: true }).eq("id", ids.admin);

const bars = [
  { key: "mango", name: "The Mango Yard", area: "Kololo", address: "Plot 12, Acacia Avenue", whatsapp: "+256700000001", contact_phone: "+256700000001", description: "Garden bar & grill. Live music on weekends.", usual_hours: "Mon–Thu 4 PM – midnight\nFri–Sat 4 PM – 2 AM\nSun 2 PM – 11 PM", is_open: true, tin: "1000000001" },
  { key: "social", name: "Kisementi Social", area: "Kisementi", address: "Cooper Road, opposite the fuel station", whatsapp: "+256700000002", contact_phone: null, description: "Sports bar with big screens.", usual_hours: "Daily 12 PM – late", is_open: true, tin: "1000000002" },
  { key: "river", name: "Riverside Lounge", area: "Bugolobi", address: "Bandali Rise, near the roundabout", whatsapp: null, contact_phone: "+256700000003", description: null, usual_hours: null, is_open: true, tin: "1000000003" },
  { key: "cellar", name: "Cellar 44", area: "Ntinda", address: "Ntinda–Kisaasi Road", whatsapp: null, contact_phone: null, description: "Cosy cellar bar. Karaoke Saturdays.", usual_hours: null, is_open: false, tin: "1000000004" },
  { key: "pending", name: "Sunset Rooftop", area: "Muyenga", address: "Tank Hill Road", whatsapp: null, contact_phone: null, description: null, usual_hours: null, is_open: false, tin: "1000000001", pending: true },
];

const barIds = {};
for (const b of bars) {
  const { data: existing } = await admin.from("bars").select("id").eq("owner_id", ids[b.key]).maybeSingle();
  let id = existing?.id;
  if (!id) {
    const { data, error } = await admin.from("bars").insert({
      owner_id: ids[b.key], name: b.name, area: b.area, address: b.address, whatsapp: b.whatsapp,
      contact_phone: b.contact_phone, description: b.description, usual_hours: b.usual_hours,
      status: b.pending ? "pending" : "approved",
    }).select("id").single();
    if (error) throw error;
    id = data.id;
    await admin.from("bar_verifications").insert({ bar_id: id, owner_phone: "+256772000000", business_address: b.address + ", Kampala", tin: b.tin });
  }
  if (!b.pending) {
    // flip twice so the open/closed status counts as "set today"
    await admin.from("bars").update({ is_open: !b.is_open }).eq("id", id);
    await admin.from("bars").update({ is_open: b.is_open }).eq("id", id);
  }
  barIds[b.key] = id;
}

// a fresh set of posts for today
await admin.from("posts").delete().in("bar_id", Object.values(barIds));
const flyerPath = `${barIds.mango}/flyers/demo-flyer.jpg`;
await admin.storage.from("media").upload(flyerPath, readFileSync(new URL("./demo-flyer.jpg", import.meta.url)), { contentType: "image/jpeg", upsert: true });

const posts = [
  { bar: "mango", kind: "happy_hour", title: "2-for-1 cocktails", details: "All house cocktails.", start_time: "17:00", end_time: "20:00" },
  { bar: "mango", kind: "event", title: "DJ Demo all night", details: "Free entry before 10 PM.", start_time: "21:00", end_time: null, flyer_path: flyerPath },
  { bar: "social", kind: "deal", title: "20% off all local beers", start_time: null, end_time: null },
  { bar: "social", kind: "event", title: "Big match on the screens", start_time: "22:00", end_time: null },
  { bar: "river", kind: "happy_hour", title: "Half-price wings", start_time: "18:00", end_time: "21:00" },
];
const postIds = {};
for (const p of posts) {
  const { data, error } = await admin.from("posts").insert({ bar_id: barIds[p.bar], kind: p.kind, title: p.title, details: p.details ?? null, start_time: p.start_time, end_time: p.end_time, flyer_path: p.flyer_path ?? null }).select("id").single();
  if (error) throw error;
  postIds[p.title] = data.id;
}

const dj = postIds["DJ Demo all night"];
const { data: c1 } = await admin.from("comments").insert({ post_id: dj, author_id: ids.brian, body: "Is there an entry fee after 10?" }).select("id").single();
await admin.from("comments").insert({ post_id: dj, author_id: ids.mango, parent_id: c1.id, body: "Free before 10 PM, a small fee after. See you tonight!" });
await admin.from("comments").insert({ post_id: dj, author_id: ids.aisha, parent_id: c1.id, body: "Went last time he played, worth it." });
await admin.from("comments").insert({ post_id: dj, author_id: ids.aisha, body: "Do you have parking?" });

console.log("Seeded. Sign in locally with any of these emails (codes arrive at http://127.0.0.1:54324):");
console.log("  admin@example.com (admin), mango@example.com (bar owner), newbar@example.com (pending bar), brian@example.com (customer)");
