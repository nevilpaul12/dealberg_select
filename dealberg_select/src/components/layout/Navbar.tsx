"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Logo } from "@/components/Logo";
import { CartButton } from "@/components/cart/CartButton";
import { SearchBar } from "@/components/layout/SearchBar";
import { MobileAccount, UserMenu } from "@/components/layout/UserMenu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { navLinks } from "@/data/home";
import { useCanChallenge } from "@/lib/challenges";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  // DealBerg staff don't raise price challenges, so they don't get that link.
  const links = useCanChallenge() ? navLinks : navLinks.filter((l) => l.href !== "/#challenge");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-line bg-white transition-shadow",
        scrolled && "shadow-[0_6px_16px_-10px_rgba(0,0,0,0.35)]"
      )}
    >
      <div className="flex h-16 items-center gap-3 px-5 md:gap-6 md:px-10 xl:px-16">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open menu"
              className="-ml-2 grid size-10 place-items-center rounded-full text-ink transition hover:bg-surface md:hidden"
            >
              <Menu className="size-5" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[84%] max-w-sm bg-white p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="border-b border-line px-5 py-5">
              <Logo tagline />
            </div>
            <nav className="flex flex-col px-3 py-4">
              {links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-3 text-lg font-medium tracking-tight text-ink transition hover:bg-surface"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto border-t border-line p-5">
              <MobileAccount onNavigate={() => setMenuOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>

        <Logo tagline />

        <SearchBar className="hidden min-w-0 md:mx-auto md:block md:max-w-2xl" />

        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <CartButton />
          <UserMenu />
        </div>
      </div>

      <div className="px-4 pb-3 md:hidden">
        <SearchBar />
      </div>

      <nav aria-label="Shop sections" className="hidden px-10 md:block xl:px-16">
        <ul className="-ml-3 flex h-11 items-center">
          {links.map((link) => (
            <li key={link.label}>
              <Link href={link.href} className="rounded-lg px-3 py-1.5 text-base font-medium text-ink transition-colors hover:bg-brand-soft hover:text-brand">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
