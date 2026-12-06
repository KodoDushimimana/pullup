"use client";

import { useActionState } from "react";
import { KAMPALA_AREAS } from "@/lib/areas";
import { registerBar, type FormState } from "../actions";

export default function RegisterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(registerBar, null);
  const v = (k: string) => state?.fields?.[k] ?? "";

  return (
    <form key={JSON.stringify(state?.fields ?? {})} action={action} className="flex flex-col gap-6 px-5 pb-10 pt-5">
      <fieldset className="flex flex-col gap-4">
        <legend className="section-label mb-3">What customers see</legend>
        <div>
          <label htmlFor="name" className="label">Bar name</label>
          <input id="name" name="name" required maxLength={60} defaultValue={v("name")} className="field" />
        </div>
        <div>
          <label htmlFor="area" className="label">Area</label>
          <select id="area" name="area" required defaultValue={v("area")} className="field">
            <option value="" disabled>Choose an area</option>
            {KAMPALA_AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="address" className="label">Street address / directions</label>
          <input id="address" name="address" required maxLength={160} defaultValue={v("address")} placeholder="e.g. Plot 12, Acacia Avenue" className="field" />
        </div>
        <div>
          <label htmlFor="maps_url" className="label">Google Maps link (optional)</label>
          <input id="maps_url" name="maps_url" type="url" defaultValue={v("maps_url")} placeholder="https://maps.app.goo.gl/…" className="field" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="contact_phone" className="label">Public phone (optional)</label>
            <input id="contact_phone" name="contact_phone" type="tel" inputMode="tel" defaultValue={v("contact_phone")} placeholder="0772 123456" className="field" />
          </div>
          <div>
            <label htmlFor="whatsapp" className="label">WhatsApp (optional)</label>
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={v("whatsapp")} placeholder="0772 123456" className="field" />
          </div>
        </div>
        <div>
          <label htmlFor="description" className="label">Short description (optional)</label>
          <input id="description" name="description" maxLength={300} defaultValue={v("description")} placeholder="e.g. Rooftop bar & grill, live music on weekends" className="field" />
        </div>
        <div>
          <label htmlFor="usual_hours" className="label">Usual opening hours (optional)</label>
          <textarea id="usual_hours" name="usual_hours" rows={3} maxLength={200} defaultValue={v("usual_hours")} placeholder={"Mon–Thu 4 PM – midnight\nFri–Sat 4 PM – 2 AM"} className="field" />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
        <legend className="section-label px-1">Verification · private</legend>
        <p className="-mt-1 text-[13px] leading-relaxed text-muted">
          Only you and the barhop team see these. We use them to confirm the bar is real before it goes live.
        </p>
        <div>
          <label htmlFor="owner_phone" className="label">Owner&apos;s phone number</label>
          <input id="owner_phone" name="owner_phone" type="tel" inputMode="tel" required autoComplete="tel" defaultValue={v("owner_phone")} placeholder="0772 123456" className="field" />
        </div>
        <div>
          <label htmlFor="business_address" className="label">Registered business address</label>
          <input id="business_address" name="business_address" required maxLength={200} defaultValue={v("business_address")} className="field" />
        </div>
        <div>
          <label htmlFor="tin" className="label">URA TIN (10 digits)</label>
          <input id="tin" name="tin" inputMode="numeric" required pattern="[0-9 ]{10,13}" defaultValue={v("tin")} placeholder="1000123456" className="field" />
        </div>
        <label className="flex items-start gap-3 text-sm leading-snug">
          <input type="checkbox" name="agree" required defaultChecked={v("agree") === "on"} className="mt-0.5 h-5 w-5 accent-[#f5a524]" />
          I confirm I own or manage this bar and these details are true.
        </label>
      </fieldset>

      {state?.error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Submitting…" : "Submit for review"}</button>
    </form>
  );
}
