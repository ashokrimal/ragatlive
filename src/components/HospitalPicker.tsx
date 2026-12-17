"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/shared/utils";

/** Keep the suggestion list short so it stays light on a slow phone. */
export const HOSPITAL_SUGGESTION_LIMIT = 8;

interface HospitalPickerProps {
  hospitals: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  noMatchesLabel: string;
  id?: string;
  className?: string;
}

export function HospitalPicker({
  hospitals,
  value,
  onChange,
  placeholder,
  noMatchesLabel,
  id,
  className,
}: HospitalPickerProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) setQuery(value);
  }, [value, open]);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? hospitals.filter((hospital) => hospital.toLowerCase().includes(q))
      : hospitals;
    return Array.from(new Set(list)).slice(0, HOSPITAL_SUGGESTION_LIMIT);
  }, [hospitals, query]);

  function select(name: string) {
    onChange(name);
    setQuery(name);
    setOpen(false);
  }

  const showList = open && hospitals.length > 0;

  return (
    <div className={cn("relative", className)}>
      <input
        id={id}
        value={query}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          onChange(next);
          setOpen(true);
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
        role="combobox"
        aria-expanded={showList}
        aria-autocomplete="list"
      />
      {showList && (
        <div
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-line bg-white shadow-lg"
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-[12px] text-ink-soft">
              {noMatchesLabel}
            </div>
          ) : (
            filtered.map((hospital) => (
              <button
                key={hospital}
                type="button"
                role="option"
                aria-selected={value === hospital}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(hospital)}
                className={cn(
                  "flex min-h-11 w-full items-center px-3 py-2 text-left text-[13px] hover:bg-blood-soft",
                  value === hospital && "bg-blood-soft font-semibold text-blood",
                )}
              >
                {hospital}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
