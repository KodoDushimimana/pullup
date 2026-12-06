"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { KIND_COLOR, KIND_LABEL, timeRange, type PostKind } from "@/lib/format";
import { IconCamera } from "@/components/icons";
import { createPost } from "../../actions";

const KINDS: { id: PostKind; placeholder: string; activeClass: string }[] = [
  { id: "happy_hour", placeholder: "e.g. 2-for-1 cocktails", activeClass: "border-amber bg-amber" },
  { id: "event", placeholder: "e.g. DJ night, live band, karaoke", activeClass: "border-violet bg-violet" },
  { id: "deal", placeholder: "e.g. 20% off local beers", activeClass: "border-mint bg-mint" },
];

export default function PostForm({ barId }: { barId: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<PostKind>("happy_hour");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [flyer, setFlyer] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pickFlyer(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy("Preparing flyer…");
    try {
      const blob = await shrinkImage(file);
      if (flyer) URL.revokeObjectURL(flyer.url);
      setFlyer({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Couldn't read that picture. Try another one.");
    } finally {
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let flyer_path: string | null = null;
    if (flyer) {
      setBusy("Uploading flyer…");
      flyer_path = `${barId}/flyers/${crypto.randomUUID()}.jpg`;
      const { error } = await createClient().storage.from("media").upload(flyer_path, flyer.blob, { contentType: "image/jpeg" });
      if (error) {
        setBusy(null);
        return setError("Couldn't upload the flyer. Check your connection and try again.");
      }
    }
    setBusy("Publishing…");
    const res = await createPost({ kind, title, details, start_time: start, end_time: end, flyer_path });
    setBusy(null);
    if (res.error) return setError(res.error);
    router.push("/owner");
    router.refresh();
  }

  const current = KINDS.find((k) => k.id === kind)!;
  const when = timeRange(start ? `${start}:00` : null, end ? `${end}:00` : null);

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 px-5 pb-10 pt-5">
      <fieldset>
        <legend className="label">What are you posting?</legend>
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map((k) => (
            <button
              type="button" key={k.id} onClick={() => setKind(k.id)} aria-pressed={kind === k.id}
              className={`h-12 rounded-2xl border text-sm font-semibold ${kind === k.id ? `${k.activeClass} text-[#141418]` : "border-line bg-surface"}`}
            >
              {KIND_LABEL[k.id]}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="title" className="label">Headline</label>
        <input id="title" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={current.placeholder} className="field" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="start" className="label">From</label>
          <input id="start" type="time" value={start} onChange={(e) => setStart(e.target.value)} className="field" />
        </div>
        <div>
          <label htmlFor="end" className="label">Until (blank = late)</label>
          <input id="end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="field" />
        </div>
      </div>

      <div>
        <label htmlFor="details" className="label">Details (optional)</label>
        <textarea id="details" rows={2} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="e.g. Free entry before 10 PM" className="field" />
      </div>

      <div className="flex flex-col gap-2">
        <span className="label mb-0">Flyer or photo (optional)</span>
        <div className="flex items-center gap-3">
          {flyer && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={flyer.url} alt="Selected flyer" className="h-24 w-[72px] rounded-lg object-cover" />
          )}
          <div className="flex flex-col gap-2">
            {flyer && <span className="text-[13px] text-[#d6d6dc]">Shrunk to {Math.round(flyer.blob.size / 1024)} KB for slow data</span>}
            <label className="btn-ghost cursor-pointer self-start">
              <IconCamera /> {flyer ? "Change" : "Add the flyer from your gallery"}
              <input type="file" accept="image/*" className="sr-only" onChange={pickFlyer} />
            </label>
            {flyer && <button type="button" onClick={() => setFlyer(null)} className="self-start text-[13px] text-muted">Remove flyer</button>}
          </div>
        </div>
        <span className="text-xs text-faint">The same flyer you&apos;d post on your WhatsApp status.</span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="label mb-0">Customers will see</span>
        <div className="flex items-center gap-2.5 rounded-xl bg-raised px-3.5 py-3">
          <span className={`shrink-0 text-[11px] font-bold uppercase tracking-wide ${KIND_COLOR[kind]}`}>{KIND_LABEL[kind]}</span>
          <span className="text-sm">{[when, title || current.placeholder.replace("e.g. ", "")].filter(Boolean).join(" · ")}</span>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">{error}</p>}
      <button type="submit" disabled={!!busy || !title.trim()} className="btn-primary">{busy ?? "Publish now"}</button>
    </form>
  );
}
