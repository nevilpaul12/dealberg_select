// Shared form field styles.

export const fieldClass =
  "h-11 w-full rounded-lg border border-line bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-ink/35 focus:border-brand focus:ring-4 focus:ring-brand/10 aria-invalid:border-sale aria-invalid:focus:ring-sale/10 disabled:bg-surface disabled:text-ink/60";

export const labelClass = "mb-1.5 block text-sm font-medium text-ink";

export const primaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-60";

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-sale">
      {children}
    </p>
  );
}
