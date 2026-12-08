"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DISTRICTS, PROVINCES } from "@/data/nepal-locations";
import { cn } from "@/shared/utils";

interface DistrictPickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DistrictPicker({
  value,
  onChange,
  placeholder,
  className,
}: DistrictPickerProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) setQuery(value);
  }, [value, open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DISTRICTS;
    return DISTRICTS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.province.toLowerCase().includes(q),
    );
  }, [query]);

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
      />
      {open && (
        <div className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-line bg-white shadow-lg">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-[12px] text-ink-soft">
              No matches
            </div>
          ) : (
            PROVINCES.map((province) => {
              const items = filtered.filter((d) => d.province === province);
              if (items.length === 0) return null;
              return (
                <div key={province}>
                  <div className="sticky top-0 bg-paper px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-soft">
                    {province}
                  </div>
                  {items.map((d) => (
                    <button
                      key={d.name}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => select(d.name)}
                      className={cn(
                        "block w-full px-3 py-2 text-left text-[13px] hover:bg-blood-soft",
                        value === d.name && "bg-blood-soft font-semibold text-blood",
                      )}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}