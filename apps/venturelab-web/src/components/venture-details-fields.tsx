import { SelectField, TextAreaField, TextField } from "@abe/ui";
import type { FormState } from "@/lib/forms";
import { CURRENCIES, STAGES, STATUSES } from "@/lib/options";

export type VentureDefaults = Partial<
  Record<
    | "name" | "tagline" | "description" | "industry" | "country_code"
    | "currency_code" | "startup_capital" | "stage" | "status",
    string | null
  >
>;

/** The venture's core details. Shared by the create and edit forms. */
export function VentureDetailsFields({
  state,
  defaults = {},
  showStatus = false,
}: {
  state: FormState;
  defaults?: VentureDefaults;
  showStatus?: boolean;
}) {
  const v = (name: keyof VentureDefaults) => state.values?.[name] ?? defaults[name] ?? "";
  const e = (name: string) => state.fieldErrors?.[name];
  const currencyOptions = CURRENCIES.some((c) => c.value === v("currency_code"))
    ? CURRENCIES
    : [...CURRENCIES, { value: v("currency_code") || "USD", label: v("currency_code") || "USD" }];

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        className="sm:col-span-2"
        label="Venture name"
        name="name"
        required
        maxLength={200}
        defaultValue={v("name")}
        error={e("name")}
      />
      <TextField
        className="sm:col-span-2"
        label="One-line summary"
        name="tagline"
        maxLength={300}
        placeholder="Solar-powered cold storage for market traders"
        defaultValue={v("tagline")}
        error={e("tagline")}
      />
      <TextAreaField
        className="sm:col-span-2"
        label="Business description"
        name="description"
        maxLength={10000}
        rows={4}
        hint="What the business does, in your own words."
        defaultValue={v("description")}
        error={e("description")}
      />
      <TextField
        label="Industry"
        name="industry"
        maxLength={200}
        placeholder="Renewable energy, retail"
        defaultValue={v("industry")}
        error={e("industry")}
      />
      <TextField
        label="Main market (country code)"
        name="country_code"
        maxLength={2}
        placeholder="ZW"
        hint="Two-letter ISO code, for example ZW, ZA or GB."
        defaultValue={v("country_code")}
        error={e("country_code")}
        autoCapitalize="characters"
      />
      <SelectField
        label="Currency"
        name="currency_code"
        options={currencyOptions}
        defaultValue={v("currency_code") || "USD"}
        error={e("currency_code")}
        hint="Used for every figure in this venture."
      />
      <TextField
        label="Available startup capital"
        name="startup_capital"
        inputMode="decimal"
        placeholder="0.00"
        hint="Optional. In the venture's currency."
        defaultValue={v("startup_capital")}
        error={e("startup_capital")}
      />
      <SelectField
        label="Stage"
        name="stage"
        options={STAGES}
        defaultValue={v("stage") || "idea"}
        error={e("stage")}
      />
      {showStatus ? (
        <SelectField
          label="Status"
          name="status"
          options={STATUSES}
          defaultValue={v("status") || "active"}
          error={e("status")}
        />
      ) : null}
    </div>
  );
}
