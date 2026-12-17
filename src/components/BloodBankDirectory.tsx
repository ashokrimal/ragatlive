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
import { formatPlace } from "@/shared/place";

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
      setGeoError("This browser cannot share a location.");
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
        setGeoError("Location was not shared. You can still filter by district.");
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
    if (name.trim().length < 3) next.name = "Enter the blood bank name.";
    if (!newDistrict) next.district = "Choose a district.";
    if (!/^[+]?[\d][\d\s()-]{5,18}\d$/.test(phone.trim())) {
      next.phone = "Enter a phone number people can call.";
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
        setFormError(data.error ?? "Could not send the entry. Try again.");
        return;
      }
      setThanks(data.message ?? "Thank you. A volunteer will check it.");
      setName("");
      setNewDistrict("");
      setCity("");
      setAddress("");
      setPhone("");
      setPhoneAlt("");
      setHours("");
    } catch {
      setFormError("Network error. Check your connection and try again.");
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
              Search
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
                placeholder="Name, city, address or number"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="bank-district">
              District
            </label>
            <select
              id="bank-district"
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className={inputClass}
            >
              <option value="">All districts</option>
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
              {locating ? "Locating…" : origin ? "Location on" : "Near me"}
            </button>
          </div>
        </div>
        {geoError && (
          <p className="mt-2 text-[12px] text-blood">{geoError}</p>
        )}
        <p className="mt-3 text-[12px] text-ink-soft" role="status">
          {results.length} blood bank{results.length === 1 ? "" : "s"}
          {district ? ` in ${district}` : ""}
          {origin ? ", nearest first" : ". Use Near me to sort by distance"}.
        </p>
      </section>

      {results.length === 0 ? (
        district && !query.trim() ? (
          <div className="card mt-4 p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-blood" />
            <h2 className="mt-3 text-lg font-bold text-ink">
              No blood bank is listed in {district} yet.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] text-ink-soft">
              Call{" "}
              <a
                href="tel:102"
                className="font-semibold text-blood underline underline-offset-4"
              >
                102
              </a>
              , go to the nearest hospital, or send the bank&apos;s number below.
            </p>
          </div>
        ) : (
          <div className="card mt-4 p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-blood" />
            <h2 className="mt-3 text-lg font-bold text-ink">No match.</h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] text-ink-soft">
              Try a different district or a shorter search. You can add a blood
              bank below.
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
                    Community
                  </span>
                ) : (
                  <BadgeCheck
                    className="h-4 w-4 shrink-0 text-safe"
                    aria-label="Checked number"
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
              Add a blood bank
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-ink-soft">
              Know a blood bank or hospital unit that is missing? Send its
              number with the form below. A volunteer will call it and check
              it before it appears on this page. Do not send a private number.
              This usually takes a few days. You can also use{" "}
              <a
                href="mailto:?subject=Add%20a%20blood%20bank&body=Name%3A%0ADistrict%3A%0APhone%3A"
                className="font-semibold text-blood underline underline-offset-4"
              >
                email
              </a>{" "}
              if the form does not work.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen((open) => !open)}
            className="btn btn-outline min-h-11 px-4 text-[13px]"
            aria-expanded={formOpen}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {formOpen ? "Close form" : "Add a number"}
          </button>
        </div>

        {formOpen && (
          <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bank-name">
                Blood bank name
              </label>
              <input
                id="bank-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                placeholder="e.g. District Hospital Blood Bank"
              />
              {errors.name && (
                <p className="mt-1 text-[11px] font-medium text-blood">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="bank-new-district">
                District
              </label>
              <select
                id="bank-new-district"
                value={newDistrict}
                onChange={(event) => setNewDistrict(event.target.value)}
                className={inputClass}
              >
                <option value="">Choose district</option>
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
                City
              </label>
              <input
                id="bank-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className={inputClass}
                placeholder="e.g. Butwal"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bank-address">
                Address
              </label>
              <input
                id="bank-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className={inputClass}
                placeholder="Street, ward or landmark"
              />
            </div>
            <div>
              <label className="label" htmlFor="bank-phone">
                Phone
              </label>
              <input
                id="bank-phone"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={inputClass}
                placeholder="071-123456 or 98XXXXXXXX"
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] font-medium text-blood">
                  {errors.phone}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="bank-phone-alt">
                Second phone (optional)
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
                Opening hours (optional)
              </label>
              <input
                id="bank-hours"
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                className={inputClass}
                placeholder="e.g. 24 hours, or 8am–5pm"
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
                {submitting ? "Sending…" : "Send for review"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
