"use client";

import { useMemo, useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";

import { getActiveCountryPack } from "@/data/countries";
import type { BloodBank } from "@/data/blood-banks";
import { fill } from "@/shared/i18n";
import { formatPlace } from "@/shared/place";
import { useLang } from "./LanguageProvider";

const DISTRICTS = getActiveCountryPack().districts;

function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function dial(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits}`;
}

const inputClass =
  "h-11 w-full rounded-xl border border-line-strong bg-white px-3 text-[14px] text-ink focus:outline-none focus:border-blood focus:ring-3 focus:ring-blood/15";

export function NearbyBloodBanks({ banks }: { banks: BloodBank[] }) {
  const { t } = useLang();
  const [district, setDistrict] = useState("");
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const results = useMemo(() => {
    const list = banks
      .filter((bank) => (district ? bank.district === district : true))
      .map((bank) => ({
        bank,
        away: origin ? distanceKm(origin, bank) : Number.POSITIVE_INFINITY,
      }));
    if (origin) list.sort((a, b) => a.away - b.away);
    else
      list.sort(
        (a, b) =>
          a.bank.district.localeCompare(b.bank.district) ||
          a.bank.name.localeCompare(b.bank.name),
      );
    return list;
  }, [banks, district, origin]);

  function locate() {
    setGeoError(null);
    if (!("geolocation" in navigator)) {
      setGeoError(t.bloodBank.geoUnsupported);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setGeoError(t.bloodBank.geoDenied);
        setLocating(false);
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  }

  return (
    <div>
      <section className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label className="label" htmlFor="stock-district">
              {t.bloodBank.district}
            </label>
            <select
              id="stock-district"
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className={inputClass}
            >
              <option value="">{t.bloodBank.allDistricts}</option>
              {DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="btn btn-outline min-h-11 w-full px-4 text-[13px] sm:w-auto"
            >
              <Navigation className="h-4 w-4" aria-hidden />
              {locating
                ? t.bloodBank.locating
                : origin
                  ? t.bloodBank.locationOn
                  : t.bloodBank.nearMe}
            </button>
          </div>
        </div>
        {geoError && (
          <p className="mt-2 text-[12px] text-blood" role="alert">
            {geoError}
          </p>
        )}
        <p className="mt-3 text-[12px] text-ink-soft" role="status">
          {fill(
            results.length === 1
              ? t.bloodBank.resultsOne
              : t.bloodBank.resultsMany,
            { n: results.length },
          )}
          {district ? fill(t.bloodBank.resultsIn, { district }) : ""}
          {origin
            ? t.bloodBank.resultsNearest
            : t.bloodBankStock.nearbyHint}
        </p>
      </section>

      {results.length === 0 ? (
        <div className="card mt-4 p-8 text-center">
          <MapPin className="mx-auto h-8 w-8 text-blood" aria-hidden />
          <h2 className="mt-3 text-lg font-bold text-ink">
            {fill(t.bloodBank.emptyDistrictTitle, { district })}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-ink-soft">
            {t.bloodBankStock.nearbyBody}
          </p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {results.map(({ bank, away }) => (
            <li key={bank.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold text-ink">
                    {bank.name}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-ink-soft">
                    {formatPlace(bank.address, bank.district)}
                  </p>
                </div>
                {Number.isFinite(away) && (
                  <span className="shrink-0 rounded-md bg-safe/10 px-2 py-1 text-[11px] font-bold text-safe">
                    {away < 1 ? "<1" : Math.round(away)} km
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={dial(bank.phone)}
                  className="btn btn-blood min-h-11 px-3 text-[12px]"
                >
                  <Phone className="h-4 w-4" aria-hidden /> {bank.phone}
                </a>
                {bank.phoneAlt && (
                  <a
                    href={dial(bank.phoneAlt)}
                    className="btn btn-outline min-h-11 px-3 text-[12px]"
                  >
                    <Phone className="h-4 w-4" aria-hidden /> {bank.phoneAlt}
                  </a>
                )}
              </div>
              {bank.hours && (
                <p className="mt-2 text-[11px] text-ink-soft">{bank.hours}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
