import { DateStepper } from "@/ui/fields";
import type { Locale } from "@/i18n";
import { isIsoDate, todayDateKey } from "@/domain/dates";

/** Web stand-in. Phones use the native picker in datePicker.native.tsx. */
export function DateField({
  label,
  value,
  onChange,
  minimum,
  previousLabel,
  nextLabel,
  allowFuture = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
  minimum?: string;
  previousLabel: string;
  nextLabel: string;
  allowFuture?: boolean;
}) {
  const max = allowFuture ? "9999-12-31" : todayDateKey();
  return (
    <DateStepper
      label={label}
      value={value}
      max={max}
      previousLabel={previousLabel}
      nextLabel={nextLabel}
      onChange={(next) => {
        if (!isIsoDate(next) || next > max) return;
        if (minimum && isIsoDate(minimum) && next < minimum) return;
        onChange(next);
      }}
    />
  );
}
