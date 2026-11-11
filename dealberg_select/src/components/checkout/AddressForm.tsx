"use client";

import type { Address } from "@/lib/addresses";
import { FieldError, fieldClass, labelClass } from "@/components/ui/form-styles";
import { cn } from "@/lib/utils";
import { INDIAN_STATES, isValidPhone, isValidPin } from "@/lib/validation";

export type AddressErrors = Partial<Record<keyof Address, string>>;

export function validateAddress(a: Address): AddressErrors {
  const e: AddressErrors = {};
  if (!a.contactName.trim()) e.contactName = "Enter the recipient’s full name.";
  if (!isValidPhone(a.phone)) e.phone = "Enter a valid 10-digit mobile number.";
  if (!a.line1.trim()) e.line1 = "Enter your house / flat number and street.";
  if (!a.city.trim()) e.city = "Enter the city.";
  if (!a.state) e.state = "Select the state.";
  if (!isValidPin(a.pincode)) e.pincode = "Enter a valid 6-digit PIN code.";
  return e;
}

const LABELS: Address["label"][] = ["Home", "Work", "Other"];

export function AddressForm({
  idPrefix,
  value,
  onChange,
  errors,
  onClearError,
}: {
  idPrefix: string;
  value: Address;
  onChange: (next: Address) => void;
  errors: AddressErrors;
  /** Called when a field with an error is edited, so its message can be cleared. */
  onClearError?: (key: keyof Address) => void;
}) {
  const set = <K extends keyof Address>(key: K, v: Address[K]) => {
    onChange({ ...value, [key]: v });
    if (errors[key]) onClearError?.(key);
  };

  const field = (key: keyof Address) => ({
    id: `${idPrefix}-${key}`,
    name: `${idPrefix}-${key}`,
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? `${idPrefix}-${key}-error` : undefined,
  });

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Address type" className="flex flex-wrap gap-2">
        {LABELS.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={value.label === l}
            onClick={() => set("label", l)}
            className={cn(
              "h-9 rounded-full border px-4 text-sm font-medium transition",
              value.label === l ? "border-brand bg-brand-soft text-brand" : "border-line text-ink/70 hover:border-ink/25"
            )}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-contactName`} className={labelClass}>
            Full name
          </label>
          <input {...field("contactName")} autoComplete="name" value={value.contactName} onChange={(e) => set("contactName", e.target.value)} className={fieldClass} />
          <FieldError id={`${idPrefix}-contactName-error`}>{errors.contactName}</FieldError>
        </div>
        <div>
          <label htmlFor={`${idPrefix}-phone`} className={labelClass}>
            Mobile number
          </label>
          <input
            {...field("phone")}
            type="tel"
            autoComplete="tel"
            value={value.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="+91 98765 43210"
            className={fieldClass}
          />
          <FieldError id={`${idPrefix}-phone-error`}>{errors.phone}</FieldError>
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-line1`} className={labelClass}>
          House / flat no., building, street
        </label>
        <input
          {...field("line1")}
          autoComplete="address-line1"
          value={value.line1}
          onChange={(e) => set("line1", e.target.value)}
          placeholder="e.g. Flat 302, Green Park Apartments, 12th Main Road"
          className={fieldClass}
        />
        <FieldError id={`${idPrefix}-line1-error`}>{errors.line1}</FieldError>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-line2`} className={labelClass}>
          Landmark / area <span className="font-normal text-ink/45">(optional)</span>
        </label>
        <input {...field("line2")} autoComplete="address-line2" value={value.line2} onChange={(e) => set("line2", e.target.value)} className={fieldClass} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${idPrefix}-city`} className={labelClass}>
            City
          </label>
          <input {...field("city")} autoComplete="address-level2" value={value.city} onChange={(e) => set("city", e.target.value)} className={fieldClass} />
          <FieldError id={`${idPrefix}-city-error`}>{errors.city}</FieldError>
        </div>
        <div>
          <label htmlFor={`${idPrefix}-state`} className={labelClass}>
            State
          </label>
          <select
            {...field("state")}
            autoComplete="address-level1"
            value={value.state}
            onChange={(e) => set("state", e.target.value)}
            className={cn(fieldClass, !value.state && "text-ink/40")}
          >
            <option value="" disabled>
              Select state
            </option>
            {INDIAN_STATES.map((s) => (
              <option key={s} value={s} className="text-ink">
                {s}
              </option>
            ))}
          </select>
          <FieldError id={`${idPrefix}-state-error`}>{errors.state}</FieldError>
        </div>
        <div>
          <label htmlFor={`${idPrefix}-pincode`} className={labelClass}>
            PIN code
          </label>
          <input
            {...field("pincode")}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={value.pincode}
            onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))}
            className={fieldClass}
          />
          <FieldError id={`${idPrefix}-pincode-error`}>{errors.pincode}</FieldError>
        </div>
      </div>
    </div>
  );
}
