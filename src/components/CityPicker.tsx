"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getCountryPack } from "@/data/countries";
import { cn } from "@/shared/utils";

interface CityPickerProps {
  district: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Country pack code; defaults to the active pack. */
  countryCode?: string;
}

export function CityPicker({
  district,
  value,
  onChange,
  placeholder,
  className,
  countryCode,
}: CityPickerProps) {
  const pack = getCountryPack(countryCode);
  const info = pack.districts.find((d) => d.name === district);
  const cities = info?.cities ?? [];
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) setQuery(value);
  }, [value, open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cities;
    return cities.filter((c) => c.toLowerCase().includes(q));
  }, [cities, query]);

  function select(name: string) {
    onChange(name);
    setQuery(name);
    setOpen(false);
  }

  return (
    <div className={cn("relative", className)}>
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          if (e.target.value === "") onChange("");
        }}
        onFocus={() => {
          setQuery(value);
          setOpen(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder}
        className="field"
        autoComplete="off"
        disabled={cities.length === 0}
      />
      {open && cities.length > 0 && (
        <div className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-line bg-white shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-[12px] text-ink-soft">
              No matches
            </div>
          ) : (
            filtered.map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(c)}
                className={cn(
                  "block w-full px-3 py-2 text-left text-[13px] hover:bg-blood-soft",
                  value === c && "bg-blood-soft font-semibold text-blood",
                )}
              >
                {c}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}