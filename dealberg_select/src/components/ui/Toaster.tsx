"use client";

import { AlertCircle, Info, X } from "lucide-react";

import { dismissToast, useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function Toaster() {
  const toast = useToast();
  return (
    <div aria-live="assertive" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] md:bottom-4 flex justify-center px-4">
      {toast && (
        <div
          key={toast.id}
          role="alert"
          className={cn(
            "pointer-events-auto flex max-w-md items-start gap-3 rounded-lg px-4 py-3 text-base shadow-[0_16px_40px_-12px_rgba(15,23,42,0.35)] animate-in fade-in-0 slide-in-from-bottom-2",
            toast.tone === "error" ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line"
          )}
        >
          {toast.tone === "error" ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#ff8a9a]" /> : <Info className="mt-0.5 size-4 shrink-0 text-brand" />}
          <p className="min-w-0 flex-1">{toast.message}</p>
          <button type="button" onClick={dismissToast} aria-label="Dismiss" className="-mr-1 grid size-6 place-items-center rounded-full opacity-60 hover:opacity-100">
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
