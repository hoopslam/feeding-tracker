export type DatePickerProps = {
  label: string;
  /** `YYYY-MM-DD`. Dates after today cannot be picked. */
  value: string;
  onChange: (value: string) => void;
  min?: string;
};

export type TimePickerProps = {
  label: string;
  /** `HH:mm`, 24-hour. Empty until one is picked. */
  value: string;
  onChange: (value: string) => void;
};
