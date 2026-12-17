"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { filterDistricts, getCountryPack } from "@/data/countries";
import { nearestDistrict } from "@/shared/district-nearby";
import { cn } from "@/shared/utils";
import { useLang } from "./LanguageProvider";

export const RECENT_DISTRICT_LIMIT = 3;

export function recentDistrictKey(countryCode: string): string {
  return `ragatlive.districts.${countryCode.toLowerCase()}`;
}

interface DistrictPickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Country pack code; defaults to the active pack. */
  countryCode?: string;
}

export function DistrictPicker({
  value,
  onChange,
  placeholder,
  className,
  countryCode,
}: DistrictPickerProps) {
  const pack = getCountryPack(countryCode);
  const DISTRICTS = pack.districts;
  const PROVINCES = pack.provinces;
  const { t } = useLang();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [typed, setTyped] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) setQuery(value);
  }, [value, open]);

  useEffect(() => {
    let saved: unknown = null;
    try {
      const raw = window.localStorage.getItem(recentDistrictKey(pack.code));
      saved = raw ? JSON.parse(raw) : null;
    } catch {
      saved = null;
    }
    if (!Array.isArray(saved)) return;
    const valid = saved
      .filter(
        (name): name is string =>
          typeof name === "string" &&
          DISTRICTS.some((district) => district.name === name),
      )
      .slice(0, RECENT_DISTRICT_LIMIT);
    setRecents(valid);
  }, [pack.code, DISTRICTS]);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  const hasQuery = typed && query.trim().length > 0;

  const filtered = useMemo(
    () => filterDistricts(hasQuery ? query : "", pack),
    [hasQuery, query, pack],
  );

  function rememberDistrict(name: string) {
    setRecents((previous) => {
      const next = [name, ...previous.filter((item) => item !== name)].slice(
        0,
        RECENT_DISTRICT_LIMIT,
      );
      try {
        window.localStorage.setItem(
          recentDistrictKey(pack.code),
          JSON.stringify(next),
        );
      } catch {
        /* storage blocked — recent list still works for this visit */
      }
      return next;
    });
  }

  function select(name: string) {
    onChange(name);
    setQuery(name);
    setOpen(false);
    setShowAll(false);
    setTyped(false);
    setGeoError(null);
    rememberDistrict(name);
  }

  function locateDistrict() {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(t.districtPicker.locationUnsupported);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const name = nearestDistrict(
          position.coords.latitude,
          position.coords.longitude,
          pack,
        );
        if (name) select(name);
        else setGeoError(t.districtPicker.locationError);
      },
      () => {
        setLocating(false);
        setGeoError(t.districtPicker.locationError);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <div className={cn("relative", className)}>
      <input
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          setTyped(true);
          setOpen(true);
          if (next === "") onChange("");
        }}
        onFocus={() => {
          setTyped(false);
          setOpen(true);
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder}
        className="field"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
      />
      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          <div className="flex flex-wrap items-center gap-1 border-b border-line/70 p-2">
            <button
              type="button"
              onClick={locateDistrict}
              disabled={locating}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-[12px] font-semibold text-ink disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5 text-blood" aria-hidden />
              {locating
                ? t.districtPicker.locating
                : t.districtPicker.nearMe}
            </button>
            {!showAll && !hasQuery && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-[12px] font-semibold text-blood underline"
              >
                {t.districtPicker.allDistricts}
              </button>
            )}
          </div>
          {geoError && (
            <p className="border-b border-line/70 bg-blush px-3 py-2 text-[12px] font-medium text-blood-dark">
              {geoError}
            </p>
          )}
          {!hasQuery && !showAll ? (
            <div className="p-2">
              {recents.length > 0 && (
                <>
                  <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-soft">
                    {t.districtPicker.recent}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recents.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => select(name)}
                        className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-[13px] font-semibold text-ink hover:bg-blood-soft"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <p className="mt-2 px-1 text-[11px] text-ink-soft">
                {t.districtPicker.searchHint}
              </p>
            </div>
          ) : (
            <div className="max-h-60 overflow-auto">
              {filtered.length === 0 ? (
                <div className="px-3 py-2 text-[12px] text-ink-soft">
                  {t.districtPicker.noMatches}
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
                            "flex min-h-11 w-full items-center px-3 py-2 text-left text-[13px] hover:bg-blood-soft",
                            value === d.name &&
                              "bg-blood-soft font-semibold text-blood",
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
      )}
    </div>
  );
}
