import Image from "next/image";
import Link from "next/link";

import logo from "@/assets/logo.png";
import { cn } from "@/lib/utils";



/**
 * The DealBerg Select logo, linking home.
 * `tagline` adds a small line under it; used in the header, mobile menu and footer, but not the
 * splash screen (which shows the large logo on its own).
 */
export function Logo({ className, size = "md", tagline = false }: { className?: string; size?: "md" | "lg"; tagline?: boolean }) {
  return (
    <Link
      href="/"

      className={cn("relative inline-flex shrink-0 flex-col items-start", className)}
    >
      <Image
        src={logo}
        alt="DealBerg Select"
        loading="eager"
        sizes={size === "lg" ? "380px" : "130px"}
        className={cn("w-auto", size === "lg" ? "h-24 md:h-32" : "h-8 md:h-11")}
      />
     
    </Link>
  );
}
