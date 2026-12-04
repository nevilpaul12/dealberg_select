import { fieldClass, labelClass } from "@/components/ui/form-styles";

/** A plain GET form: choosing months changes the URL, and the server renders the page again. */
export function MonthPicker({ fields }: { fields: { name: string; label: string; value: string }[] }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3">
      {fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={`month-${f.name}`} className={labelClass}>
            {f.label}
          </label>
          <input id={`month-${f.name}`} type="month" name={f.name} defaultValue={f.value} required className={fieldClass} />
        </div>
      ))}
      <button type="submit" className="h-11 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep">
        Show
      </button>
    </form>
  );
}

const istMonth = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
export const thisMonth = () => istMonth(new Date());
export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export const monthName = (m: string) => new Date(`${m}-01T00:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
