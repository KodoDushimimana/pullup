import Link from "next/link";
import { KIND_COLOR, KIND_LABEL, type OpenState, type PostKind } from "@/lib/format";
import { IconBack, IconGlass, IconStore, IconUser } from "./icons";

export function KindTag({ kind, suffix }: { kind: PostKind; suffix?: string | null }) {
  return (
    <span className={`shrink-0 text-[11px] font-bold uppercase tracking-wide ${KIND_COLOR[kind]}`}>
      {KIND_LABEL[kind]}
      {suffix ? ` · ${suffix}` : ""}
    </span>
  );
}

export function OpenPill({ state, closesNote }: { state: OpenState; closesNote?: string }) {
  if (state === "open")
    return (
      <span className="shrink-0 rounded-full bg-mint/15 px-2.5 py-1 text-xs font-semibold text-mint">
        ● {closesNote ?? "Open now"}
      </span>
    );
  if (state === "closed")
    return <span className="shrink-0 rounded-full bg-line px-2.5 py-1 text-xs font-semibold text-[#c9c9d1]">Closed today</span>;
  return <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-muted">Not updated today</span>;
}

export function BackHeader({ href, title, subtitle }: { href: string; title: string; subtitle?: string }) {
  return (
    <header className="flex items-center gap-3 border-b border-line px-4 py-3">
      <Link href={href} aria-label="Back" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line">
        <IconBack />
      </Link>
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-semibold">{title}</h1>
        {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}

export function BottomNav({ active }: { active: "tonight" | "account" | "owner" }) {
  const item = (key: typeof active, href: string, label: string, icon: React.ReactNode) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`flex flex-1 flex-col items-center gap-1 py-2 text-[11px] ${active === key ? "font-semibold text-amber" : "text-muted"}`}
    >
      {icon}
      {label}
    </Link>
  );
  return (
    <nav className="sticky bottom-0 flex border-t border-line bg-[#141418] px-2 pb-3 pt-1.5">
      {item("tonight", "/", "Tonight", <IconGlass />)}
      {item("account", "/account", "Account", <IconUser />)}
      {item("owner", "/owner", "For bars", <IconStore />)}
    </nav>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: React.ReactNode }) {
  const tones = {
    info: "border-line bg-surface text-ink",
    warn: "border-amber/40 bg-amber/10 text-ink",
    error: "border-danger/40 bg-danger/10 text-ink",
    ok: "border-mint/40 bg-mint/10 text-ink",
  };
  return <div role={tone === "error" ? "alert" : undefined} className={`rounded-2xl border p-4 text-sm leading-relaxed ${tones[tone]}`}>{children}</div>;
}
