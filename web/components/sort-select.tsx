"use client";

// Tartib tanlangan zahoti qoʻllanadi: alohida "Qoʻllash" bosish kerakligini xaridorlar payqamaydi.
export function SortSelect({ options, value }: { options: Array<{ value: string; label: string }>; value: string }) {
  return (
    <select
      name="sort"
      defaultValue={value}
      aria-label="Tartib"
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
      className="bg-transparent pr-1 font-semibold outline-none"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}
