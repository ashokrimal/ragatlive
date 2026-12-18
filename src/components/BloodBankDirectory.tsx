"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Search,
} from "lucide-react";

import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import type { BloodBank } from "@/data/blood-banks";
import { cn } from "@/shared/utils";
import { fill } from "@/shared/i18n";
import { formatPlace } from "@/shared/place";
import { useLang } from "./LanguageProvider";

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

function bankText(bank: BloodBank): string {
  return [bank.name, bank.city, bank.district, bank.address, bank.phone]
    .join(" ")
    .toLowerCase();
}

const inputClass =
  "h-11 w-full rounded-xl border border-line-strong bg-white px-3 text-[14px] text-ink outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15";

export function BloodBankDirectory({ banks }: { banks: BloodBank[] }) {
  const { t } = useLang();
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState("");
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(true);

  const [newDistrict, setNewDistrict] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneAlt, setPhoneAlt] = useState("");
  const [hours, setHours] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [thanks, setThanks] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = banks
      .filter((bank) => (district ? bank.district === district : true))
      .filter((bank) => (q ? bankText(bank).includes(q) : true))
      .map((bank) => ({
        bank,
        away:
          origin && bank.lat && bank.lng
            ? distanceKm(origin, bank)
            : Number.POSITIVE_INFINITY,
      }));
    if (origin) list.sort((a, b) => a.away - b.away);
    else
      list.sort(
        (a, b) =>
          a.bank.district.localeCompare(b.bank.district) ||
          a.bank.name.localeCompare(b.bank.name),
      );
    return list;
  }, [banks, district, origin, query]);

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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setErrors({});
    setThanks(null);

    const next: Record<string, string> = {};
    if (name.trim().length < 3) next.name = t.bloodBank.errName;
    if (!newDistrict) next.district = t.bloodBank.errDistrict;
    if (!/^[+]?[\d][\d\s()-]{5,18}\d$/.test(phone.trim())) {
      next.phone = t.bloodBank.errPhone;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/blood-banks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          district: newDistrict,
          city,
          address,
          phone,
          phoneAlt,
          hours,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok || !data.ok) {
        setErrors(data.errors ?? {});
        setFormError(data.error ?? t.bloodBank.errSend);
        return;
      }
      setThanks(data.message ?? t.bloodBank.thanks);
      setName("");
      setNewDistrict("");
      setCity("");
      setAddress("");
      setPhone("");
      setPhoneAlt("");
      setHours("");
    } catch {
      setFormError(t.bloodBank.errNetwork);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <section className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto]">
          <div>
            <label className="label" htmlFor="bank-search">
              {t.bloodBank.search}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
                aria-hidden
              />
              <input
                id="bank-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.bloodBank.searchPlaceholder}
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="bank-district">
              {t.bloodBank.district}
            </label>
            <select
              id="bank-district"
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
          <p className="mt-2 text-[12px] text-blood">{geoError}</p>
        )}
        <p className="mt-3 text-[12px] text-ink-soft" role="status">
          {fill(
            results.length === 1
              ? t.bloodBank.resultsOne
              : t.bloodBank.resultsMany,
            { n: results.length },
          )}
          {district ? fill(t.bloodBank.resultsIn, { district }) : ""}
          {origin ? t.bloodBank.resultsNearest : t.bloodBank.resultsHint}.
        </p>
      </section>

      {results.length === 0 ? (
        district && !query.trim() ? (
          <div className="card mt-4 p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-blood" />
            <h2 className="mt-3 text-lg font-bold text-ink">
              {fill(t.bloodBank.emptyDistrictTitle, { district })}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] text-ink-soft">
              {t.bloodBank.emergencyNoteBefore}{" "}
              <a
                href="tel:102"
                className="font-semibold text-blood underline underline-offset-4"
              >
                102
              </a>
              {t.bloodBank.emergencyNoteAfter}
            </p>
          </div>
        ) : (
          <div className="card mt-4 p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-blood" />
            <h2 className="mt-3 text-lg font-bold text-ink">
              {t.bloodBank.noMatch}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] text-ink-soft">
              {t.bloodBank.noMatchBody}
            </p>
          </div>
        )
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {results.map(({ bank, away }) => (
            <li key={bank.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold text-ink">{bank.name}</h2>
                  <p className="mt-0.5 text-[12px] text-ink-soft">
                    {formatPlace(bank.address, bank.district)}
                  </p>
                </div>
                {Number.isFinite(away) ? (
                  <span className="shrink-0 rounded-md bg-safe/10 px-2 py-1 text-[11px] font-bold text-safe">
                    {away < 1 ? "<1" : Math.round(away)} km
                  </span>
                ) : bank.community ? (
                  <span className="shrink-0 rounded-md bg-paper px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                    {t.bloodBank.community}
                  </span>
                ) : (
                  <BadgeCheck
                    className="h-4 w-4 shrink-0 text-safe"
                    aria-label={t.bloodBank.checkedNumber}
                  />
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

      <section className="card mt-6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              {t.bloodBank.addTitle}
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink-soft">
              {t.bloodBank.addBody}{" "}
              <a
                href="mailto:?subject=Add%20a%20blood%20bank&body=Name%3A%0ADistrict%3A%0APhone%3A"
                className="font-semibold text-blood underline underline-offset-4"
              >
                {t.bloodBank.email}
              </a>{" "}
              {t.bloodBank.emailAfter}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen((open) => !open)}
            className="btn btn-outline min-h-11 px-4 text-[13px]"
            aria-expanded={formOpen}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {formOpen ? t.bloodBank.closeForm : t.bloodBank.addNumber}
          </button>
        </div>

        {formOpen && (
          <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bank-name">
                {t.bloodBank.bankName}
              </label>
              <input
                id="bank-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                placeholder={t.bloodBank.bankNamePlaceholder}
              />
              {errors.name && (
                <p className="mt-1 text-[11px] font-medium text-blood">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="bank-new-district">
                {t.bloodBank.district}
              </label>
              <select
                id="bank-new-district"
                value={newDistrict}
                onChange={(event) => setNewDistrict(event.target.value)}
                className={inputClass}
              >
                <option value="">{t.bloodBank.chooseDistrict}</option>
                {DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              {errors.district && (
                <p className="mt-1 text-[11px] font-medium text-blood">
                  {errors.district}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="bank-city">
                {t.bloodBank.city}
              </label>
              <input
                id="bank-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className={inputClass}
                placeholder={t.bloodBank.cityPlaceholder}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bank-address">
                {t.bloodBank.address}
              </label>
              <input
                id="bank-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className={inputClass}
                placeholder={t.bloodBank.addressPlaceholder}
              />
            </div>
            <div>
              <label className="label" htmlFor="bank-phone">
                {t.bloodBank.phone}
              </label>
              <input
                id="bank-phone"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={inputClass}
                placeholder={t.bloodBank.phonePlaceholder}
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] font-medium text-blood">
                  {errors.phone}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="bank-phone-alt">
                {t.bloodBank.secondPhone}
              </label>
              <input
                id="bank-phone-alt"
                inputMode="tel"
                value={phoneAlt}
                onChange={(event) => setPhoneAlt(event.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bank-hours">
                {t.bloodBank.hours}
              </label>
              <input
                id="bank-hours"
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                className={inputClass}
                placeholder={t.bloodBank.hoursPlaceholder}
              />
            </div>

            {formError && (
              <div className="sm:col-span-2 flex items-start gap-2 rounded-lg border border-blood/25 bg-blush px-3 py-2.5 text-[12px] font-medium text-blood-dark">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {formError}
              </div>
            )}
            {thanks && (
              <p className="sm:col-span-2 rounded-lg border border-safe/25 bg-safe/10 px-3 py-2.5 text-[12px] font-medium text-safe">
                {thanks}
              </p>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className={cn("btn btn-blood min-h-11 px-4 text-[13px]")}
              >
                {submitting ? t.bloodBank.sending : t.bloodBank.sendForReview}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
