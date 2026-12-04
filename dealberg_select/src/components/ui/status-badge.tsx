import { cn } from "@/lib/utils";

const tones = {
  pending: { wrap: "bg-gold-soft text-gold ring-gold/15", dot: "bg-gold" },
  success: { wrap: "bg-success/10 text-success ring-success/15", dot: "bg-success" },
  info: { wrap: "bg-surface-2 text-ink/70 ring-line", dot: "bg-ink/50" },
  muted: { wrap: "bg-surface-2 text-ink/70 ring-line", dot: "bg-ink/30" },
} as const;

/** Pill status label; `live` adds a pulsing dot for in-progress states. */
export function StatusBadge({
  tone,
  live,
  children,
  className,
}: {
  tone: keyof typeof tones;
  live?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset", t.wrap, className)}>
      <span className="relative flex size-1.5">
        {live && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:animate-none", t.dot)} />}
        <span className={cn("relative inline-flex size-1.5 rounded-full", t.dot)} />
      </span>
      {children}
    </span>
  );
}
