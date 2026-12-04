// Frame shared by every "My organisation" page: the org's name and the section tabs.
// A Server Component (no "use client"): it's plain markup with links, so it ships no JavaScript.
import Image from "next/image";
import Link from "next/link";

import { OrgNav, type OrgTab } from "@/components/organisation/OrgNav";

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
    <div className="-mb-16 grid min-w-0 lg:min-h-[70vh] lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="min-w-0 border-b border-line bg-surface px-5 pt-6 md:px-10 lg:border-b-0 lg:border-r lg:px-5 lg:py-8">
        <div className="lg:sticky lg:top-36">
          <div className="flex items-center gap-3 lg:px-2">
            {org.logoUrl ? (
              <Image src={org.logoUrl} alt="" width={48} height={48} className="size-12 rounded-xl border border-line bg-white object-contain p-1.5" unoptimized />
            ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand text-xl font-bold text-white" aria-hidden>
                {org.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight text-ink">{org.name}</h1>
              <p className="text-sm text-ink/75">Company admin</p>
            </div>
          </div>

          <OrgNav active={active} />
        </div>
      </aside>
      <div className="min-w-0 px-5 pb-20 pt-8 md:px-10 lg:pt-10 xl:px-14">{children}</div>
    </div>
  );
}

export function NoAccess() {
  return (
    <section className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-ink">Organisation admins only</h1>
      <p className="mt-2 text-sm text-ink/70">
        This area shows an organisation&apos;s activity and lets its admin manage employees. Your account doesn&apos;t have that role.
      </p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-brand px-6 text-sm font-medium text-white transition hover:bg-brand-deep">
        Back to the store
      </Link>
    </section>
  );
}
