"use client";

import { openLogin } from "@/lib/login-modal";

export function LoginButton({
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={className}
      onClick={(e) => {
        onClick?.(e);
        openLogin();
      }}
      {...props}
    >
      {children}
    </button>
  );
}
