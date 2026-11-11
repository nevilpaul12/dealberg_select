import { cn } from "@/lib/utils";

export function SectionHeading({
  title,
  kicker,
  description,
  className,
  children,
  align = "left",
}: {
  title: React.ReactNode;
  kicker?: string;
  description?: string;
  className?: string;
  children?: React.ReactNode;
  align?: "left" | "center";
}) {
  return (
    <div
      className={cn(
        "mb-8 flex gap-4 md:mb-10",
        align === "center" ? "flex-col items-center text-center" : "items-end justify-between",
        className
      )}
    >
      <div className={cn(align === "center" && "max-w-2xl")}>
        {kicker && (
          <p className="mb-3 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-ink/45">
            <span className="size-1.5 rounded-full bg-brand-gradient" aria-hidden />
            {kicker}
          </p>
        )}
        <h2 className="font-heading text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink md:text-[44px]">
          {title}
        </h2>
        {description && <p className="mt-3 text-base leading-relaxed text-ink/55">{description}</p>}
      </div>
      {children}
    </div>
  );
}
