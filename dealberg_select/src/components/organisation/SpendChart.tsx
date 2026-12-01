"use client";

// Spend per month, last 6 months: a column chart in the "emphasis" form.
// The current month is the story, so it's drawn in ink. Earlier months are context, in gray.
//
// Chart rules followed (see the dataviz guidelines):
//   - one series, so no legend box: the card title names what's plotted
//   - columns ≤ 24px wide, 4px rounded top, square on the baseline; hairline gridlines
//   - only the current month carries a direct label; every value is on hover/focus AND in the table view
//   - the gray fails 3:1 contrast on white on purpose (so it recedes), which is why the table view exists
//   - text always uses text colors, never the bar color

import { useId, useState } from "react";

import { cn } from "@/lib/utils";

type Point = { month: string; orders: number; spend: number };

const inrFull = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });
const monthShort = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" });
const monthLong = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** A round axis maximum and step: 3 gridlines at clean values (₹0 / ₹50K / ₹1L / ₹1.5L). */
function niceScale(max: number) {
  if (max <= 0) return { top: 1, step: 1 };
  const rough = max / 3;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough)!;
  return { top: step * Math.ceil(max / step), step };
}

const PLOT_HEIGHT = 250;

export function SpendChart({ data }: { data: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();

  const max = Math.max(...data.map((d) => d.spend));
  const { top, step } = niceScale(max);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const lastIndex = data.length - 1;
  const empty = max === 0;

  return (
    <div>
      {empty ? (
        <div className="grid place-items-center rounded-xl bg-surface text-sm text-ink/50" style={{ height: PLOT_HEIGHT + 28 }}>
          No orders in the last 6 months yet
        </div>
      ) : (
        <div className="flex gap-3">
          {/* Y axis labels */}
          <div className="relative w-12 shrink-0 text-right text-[11px] tabular-nums text-ink/45" style={{ height: PLOT_HEIGHT }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0" style={{ bottom: `${(t / top) * 100}%`, transform: "translateY(50%)" }}>
                {inrCompact.format(t)}
              </span>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            {/* Plot */}
            <div className="relative" style={{ height: PLOT_HEIGHT }} onPointerLeave={() => setActive(null)}>
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
              ))}

              <div className="absolute inset-0 flex">
                {data.map((d, i) => {
                  const h = (d.spend / top) * 100;
                  const isCurrent = i === lastIndex;
                  const isActive = active === i;
                  return (
                    // The whole column slot is the hit target, not just the thin bar.
                    <button
                      key={d.month}
                      type="button"
                      className="group relative flex flex-1 items-end justify-center outline-none"
                      aria-label={`${monthLong(d.month)}: ${inrFull.format(d.spend)} across ${d.orders} ${d.orders === 1 ? "order" : "orders"}`}
                      aria-describedby={showTable ? tableId : undefined}
                      onPointerEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      onBlur={() => setActive(null)}
                    >
                      {d.spend > 0 && (
                        <span
                          className={cn(
                            "relative block w-full max-w-6 rounded-t-[4px] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ink group-focus-visible:ring-offset-2",
                            isCurrent ? (isActive ? "bg-[#3f3f46]" : "bg-[#18181b]") : isActive ? "bg-[#71717a]" : "bg-[#a1a1aa]",
                          )}
                          style={{ height: `${Math.max(h, 1.5)}%` }}
                        >
                          {/* Direct label: the current month only. */}
                          {isCurrent && !isActive && (
                            <span className="absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-ink">
                              {inrCompact.format(d.spend)}
                            </span>
                          )}
                        </span>
                      )}

                      {/* Tooltip: value first (strong), label second. */}
                      {isActive && (
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute z-10 w-max -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-left text-white shadow-lg"
                          style={{ bottom: `calc(${Math.max(h, 1.5)}% + 8px)`, left: "50%" }}
                        >
                          <span className="block text-sm font-semibold tabular-nums">{inrFull.format(d.spend)}</span>
                          <span className="block text-[11px] text-white/65">
                            {monthLong(d.month)} · {d.orders} {d.orders === 1 ? "order" : "orders"}
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* X axis */}
            <div className="mt-2 flex text-[11px] text-ink/45">
              {data.map((d, i) => (
                <span key={d.month} className={cn("flex-1 text-center", i === lastIndex && "font-semibold text-ink")}>
                  {monthShort(d.month)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setShowTable((s) => !s)}
        aria-expanded={showTable}
        aria-controls={tableId}
        className="mt-4 text-xs font-medium text-ink/55 underline-offset-4 transition hover:text-ink hover:underline"
      >
        {showTable ? "Hide table" : "Show as table"}
      </button>

      {showTable && (
        <table id={tableId} className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink/45">
            <tr>
              <th className="py-2 font-medium">Month</th>
              <th className="py-2 text-right font-medium">Orders</th>
              <th className="py-2 text-right font-medium">Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {data.map((d) => (
              <tr key={d.month}>
                <td className="py-2">{monthLong(d.month)}</td>
                <td className="py-2 text-right">{d.orders}</td>
                <td className="py-2 text-right">{inrFull.format(d.spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
