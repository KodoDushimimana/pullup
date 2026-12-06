"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { shrinkImage } from "@/lib/image";
import { IconCamera } from "@/components/icons";
import { setPhoto } from "./actions";

export default function PhotoUpload({ barId, hasPhoto }: { barId: string; hasPhoto: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await shrinkImage(file, 1280, 0.75);
      const path = `${barId}/photo-${Date.now()}.jpg`;
      const { error } = await createClient().storage.from("media").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const res = await setPhoto(path);
      if (res.error) throw new Error(res.error);
      router.refresh();
    } catch {
      setError("Couldn't upload the photo. Try a smaller picture.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="btn-ghost w-full cursor-pointer">
        <IconCamera /> {busy ? "Uploading…" : hasPhoto ? "Change bar photo" : "Add a bar photo"}
        <input type="file" accept="image/*" className="sr-only" onChange={onFile} disabled={busy} />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
