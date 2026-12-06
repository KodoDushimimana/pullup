"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

type Kind = "view" | "directions" | "call" | "whatsapp";

function log(barId: string, kind: Kind) {
  // fire and forget: stats should never block the customer
  createClient().from("bar_events").insert({ bar_id: barId, kind }).then(() => {});
}

/** With href: a link that records a tap. Without: records one view per visit. */
export default function Track({
  barId, kind, href, className, children,
}: { barId: string; kind: Kind; href?: string; className?: string; children?: React.ReactNode }) {
  useEffect(() => {
    if (href) return;
    const key = `viewed:${barId}:${new Date().toDateString()}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    log(barId, kind);
  }, [barId, kind, href]);

  if (!href) return null;
  const external = href.startsWith("http");
  return (
    <a href={href} className={className} onClick={() => log(barId, kind)} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}
