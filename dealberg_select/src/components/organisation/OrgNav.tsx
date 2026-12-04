"use client";

// The section links: a sidebar on wide screens, a row that scrolls sideways on small ones.
// A Client Component only so that row can bring the current section into view.
import { BarChart3, BookOpen, LayoutDashboard, type LucideIcon, ReceiptIndianRupee, Settings, Smartphone, TicketPercent, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

const TABS = [
  { id: "overview", label: "Overview", href: "/organisation", icon: LayoutDashboard },
  { id: "employees", label: "Employees", href: "/organisation/employees", icon: UserRound },
  { id: "teams", label: "Teams", href: "/organisation/teams", icon: UsersRound },
  { id: "catalogs", label: "Catalogs", href: "/organisation/catalogs", icon: BookOpen },
  { id: "coupons", label: "Coupons", href: "/organisation/coupons", icon: TicketPercent },
  { id: "billing", label: "Billing", href: "/organisation/billing", icon: ReceiptIndianRupee },
  { id: "reimbursements", label: "Reimbursements", href: "/organisation/reimbursements", icon: Smartphone },
  { id: "reports", label: "Reports", href: "/organisation/reports", icon: BarChart3 },
  { id: "settings", label: "Settings", href: "/organisation/settings", icon: Settings },
] as const satisfies { id: string; label: string; href: string; icon: LucideIcon }[];

export type OrgTab = (typeof TABS)[number]["id"];

export function OrgNav({ active }: { active: OrgTab }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = ref.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && link) row.scrollLeft = link.offsetLeft - row.offsetLeft - 20;
  }, [active]);

  return (
    <nav ref={ref} aria-label="Organisation sections" className="no-scrollbar -mx-5 mt-5 flex gap-1 overflow-x-auto px-5 pb-3 md:-mx-10 md:px-10 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
      {TABS.map(({ id, label, href, icon: Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={active === id ? "page" : undefined}
          className={cn(
            "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-base font-medium transition-colors",
            active === id ? "bg-brand text-white" : "text-ink hover:bg-brand-soft hover:text-brand",
          )}
        >
          <Icon className="size-5 shrink-0" aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );
}
