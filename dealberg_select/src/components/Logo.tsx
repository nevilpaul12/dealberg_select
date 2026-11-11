import Image from "next/image";
import Link from "next/link";

import logo from "@/assets/logo.png";
import { cn } from "@/lib/utils";

export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <Link
      href="/"
      aria-label="DealBerg Select home"
      className={cn("relative inline-flex shrink-0 items-center", className)}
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
