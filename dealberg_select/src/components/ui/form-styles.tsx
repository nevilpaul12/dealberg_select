// Shared form field styles.

export const fieldClass =
  "h-12 w-full rounded-lg border border-input bg-white px-3.5 text-base text-ink outline-none transition placeholder:text-ink/65 focus:border-brand focus:ring-4 focus:ring-brand/10 aria-invalid:border-sale aria-invalid:focus:ring-sale/10 disabled:bg-surface disabled:text-ink/60";

export const labelClass = "mb-1.5 block text-base font-medium text-ink";

export const primaryButtonClass =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand px-6 text-base font-semibold text-white transition hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-60";

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-sm font-medium text-sale">
      {children}
    </p>
  );
}
