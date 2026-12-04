"use client";

import { Building2, ChevronDown, LogOut, Package, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";

import { LoginButton } from "@/components/auth/LoginButton";
import { initials, type Session, signOut, useSession } from "@/lib/auth";

const ACCOUNT_LINKS = [
  { href: "/account", label: "My profile", icon: UserRound },
  { href: "/account#challenges", label: "My price challenges", icon: Sparkles },
  { href: "/account#orders", label: "My orders", icon: Package },
];

/**
 * Org admins also get "My organisation" (their company's dashboard). DealBerg staff don't get
 * "My price challenges": they answer challenges in the separate admin app (dealberg_super_admin).
 */
const linksFor = (session: Session) =>
  session.role === "ORG_ADMIN"
    ? [...ACCOUNT_LINKS, { href: "/organisation", label: "My organisation", icon: Building2 }]
    : session.role === "SUPER_ADMIN"
      ? ACCOUNT_LINKS.filter((l) => l.href !== "/account#challenges")
      : ACCOUNT_LINKS;

export function UserMenu() {
  const session = useSession();

  if (!session) {
    return (
      <LoginButton
        aria-label="Log in"
        className="grid size-10 place-items-center rounded-lg border border-line text-ink transition hover:border-ink/25 hover:bg-surface md:flex md:h-10 md:w-auto md:gap-2 md:px-4"
      >
        <UserRound className="size-4.5" />
        <span className="hidden text-sm font-semibold md:inline">Log in</span>
      </LoginButton>
    );
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Account: ${session.name}`}
        className="flex items-center gap-2.5 rounded-full p-1 text-left transition hover:bg-surface md:pr-3"
      >
        <span className="grid size-9 place-items-center rounded-full bg-brand-soft font-heading text-xs font-bold text-brand">
          {initials(session.name)}
        </span>
        <span className="hidden min-w-0 md:block">
          <span className="block max-w-36 truncate text-sm font-semibold leading-tight text-ink">{session.name}</span>
          <span className="block text-xs leading-tight text-ink/70">My account</span>
        </span>
        <ChevronDown className="hidden size-4 text-ink/70 md:block" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-64 rounded-xl border border-line bg-white p-2 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.2)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">{session.name}</p>
            <p className="truncate text-xs text-ink/70">{session.email}</p>
            <p className="mt-2 inline-flex rounded-full bg-surface px-2.5 py-1 text-sm font-medium text-ink/70">
              {session.organization ? `${session.organization.name} member` : "DealBerg member"}
            </p>
          </div>
          <div className="my-1 h-px bg-line" />
          {linksFor(session).map(({ href, label, icon: Icon }) => (
            <Popover.Close key={href} asChild>
              <Link
                href={href}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface"
              >
                <Icon className="size-4 text-ink/70" /> {label}
              </Link>
            </Popover.Close>
          ))}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-surface"
          >
            <LogOut className="size-4 text-ink/70" /> Sign out
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function MobileAccount({ onNavigate }: { onNavigate: () => void }) {
  const session = useSession();

  if (!session) {
    return (
      <LoginButton
        onClick={onNavigate}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-ink text-sm font-semibold text-white transition hover:bg-brand"
      >
        <UserRound className="size-4.5" /> Log in
      </LoginButton>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-brand-soft font-heading text-xs font-bold text-brand">
          {initials(session.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{session.name}</p>
          <p className="truncate text-xs text-ink/70">{session.email}</p>
        </div>
      </div>
      <div className="mt-4 space-y-1">
        {linksFor(session).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm font-medium text-ink transition hover:bg-surface"
          >
            <Icon className="size-4 text-ink/70" /> {label}
          </Link>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          void signOut();
          onNavigate();
        }}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line text-sm font-semibold text-ink transition hover:bg-surface"
      >
        <LogOut className="size-4" /> Sign out
      </button>
    </div>
  );
}
