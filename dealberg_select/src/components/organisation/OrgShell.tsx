// Frame shared by every "My organisation" page: the org's name and the Overview / Employees tabs.
// A Server Component (no "use client"): it's plain markup with links, so it ships no JavaScript.
import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

const TABS = [
  { id: "overview", label: "Overview", href: "/organisation" },
  { id: "employees", label: "Employees", href: "/organisation/employees" },
  { id: "settings", label: "Settings", href: "/organisation/settings" },
] as const;

export type OrgTab = (typeof TABS)[number]["id"];

export function OrgShell({
  org,
  active,
  children,
}: {
  org: { name: string; logoUrl: string | null };
  active: OrgTab;
  children: React.ReactNode;
}) {
  return (
    <div className="px-5 py-8 md:px-10 md:py-12 xl:px-16">
      <div className="flex items-center gap-4">
        {org.logoUrl ? (
          <Image src={org.logoUrl} alt="" width={56} height={56} className="size-14 rounded-2xl border border-line object-contain p-1.5" unoptimized />
        ) : (
          <span className="grid size-14 place-items-center rounded-2xl bg-ink font-heading text-xl font-semibold text-white" aria-hidden>
            {org.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink/45">My organisation</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-ink">{org.name}</h1>
        </div>
      </div>

      <nav aria-label="Organisation sections" className="mt-6 flex gap-6 border-b border-line">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={active === t.id ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-3 text-sm font-medium transition-colors",
              active === t.id ? "border-ink text-ink" : "border-transparent text-ink/50 hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="mt-8">{children}</div>
    </div>
  );
}

export function NoAccess() {
  return (
    <section className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">Organisation admins only</h1>
      <p className="mt-2 text-sm text-ink/55">
        This area shows an organisation&apos;s activity and lets its admin manage employees. Your account doesn&apos;t have that role.
      </p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-medium text-white transition hover:bg-brand-deep">
        Back to the store
      </Link>
    </section>
  );
}
