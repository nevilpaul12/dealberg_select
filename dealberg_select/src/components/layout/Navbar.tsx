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
import { cn } from "@/lib/utils";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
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
        "sticky top-0 z-40 border-b bg-white/75 backdrop-blur-xl backdrop-saturate-150 transition-[border-color,box-shadow] duration-300",
        scrolled ? "border-line shadow-[0_1px_12px_-6px_rgba(0,0,0,0.12)]" : "border-transparent"
      )}
    >
      <div className="flex h-16 items-center gap-3 px-5 md:px-10 xl:px-16 xl:gap-8">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open menu"
              className="-ml-2 grid size-10 place-items-center rounded-full text-ink transition hover:bg-surface xl:hidden"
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
              {navLinks.map((link) => (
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

        <nav aria-label="Categories" className="hidden shrink-0 xl:block">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  className="whitespace-nowrap rounded-full px-3 py-2 text-sm text-ink/65 transition hover:bg-surface hover:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <SearchBar className="ml-auto hidden min-w-0 max-w-xs md:block" />

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <CartButton />
          <UserMenu />
        </div>
      </div>

      <div className="px-4 pb-3 md:hidden">
        <SearchBar />
      </div>
    </header>
  );
}
