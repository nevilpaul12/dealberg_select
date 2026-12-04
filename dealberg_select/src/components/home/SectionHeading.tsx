export function SectionHeading({ title, description, children }: { title: React.ReactNode; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-heading text-2xl font-bold leading-tight text-ink md:text-[34px]">{title}</h2>
        {description && <p className="mt-1.5 max-w-2xl text-base text-ink/75">{description}</p>}
      </div>
      {children}
    </div>
  );
}
