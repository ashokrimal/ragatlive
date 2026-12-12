"use client";

import type { AvailabilitySchedule } from "@/shared/availability";
import { parseClockTime } from "@/shared/availability";
import { useLang } from "./LanguageProvider";

export interface DayScheduleRow {
  enabled: boolean;
  start: string;
  end: string;
}

export function emptyWeek(start = "09:00", end = "17:00"): DayScheduleRow[] {
  return Array.from({ length: 7 }, () => ({ enabled: false, start, end }));
}

export function scheduleToRows(
  schedule?: AvailabilitySchedule | null,
): DayScheduleRow[] {
  const rows = emptyWeek();
  for (const window of schedule ?? []) {
    if (!Number.isInteger(window.day) || window.day < 0 || window.day > 6) continue;
    if (rows[window.day].enabled) continue;
    rows[window.day] = {
      enabled: true,
      start: window.start || "09:00",
      end:
        !window.end || window.end === "24:00"
          ? "23:59"
          : window.end,
    };
  }
  return rows;
}

export function rowsToSchedule(rows: DayScheduleRow[]): AvailabilitySchedule {
  const out: AvailabilitySchedule = [];
  rows.forEach((row, day) => {
    if (!row.enabled) return;
    out.push({ day, start: row.start, end: row.end });
  });
  return out;
}

export function scheduleRowsValid(rows: DayScheduleRow[]): boolean {
  return rows.every((row) => {
    if (!row.enabled) return true;
    const start = parseClockTime(row.start);
    const end = parseClockTime(row.end);
    return start !== null && end !== null && start < end;
  });
}

export function AvailabilityScheduleEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: DayScheduleRow[];
  onChange: (rows: DayScheduleRow[]) => void;
  disabled?: boolean;
}) {
  const { t } = useLang();
  const schedule = t.donorForm.schedule;

  function patch(day: number, changes: Partial<DayScheduleRow>) {
    onChange(value.map((row, index) => (index === day ? { ...row, ...changes } : row)));
  }

  return (
    <div className="space-y-1.5" aria-label={schedule.title}>
      {value.map((row, day) => (
        <div
          key={day}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2"
        >
          <label className="flex min-h-8 min-w-24 items-center gap-2 text-[12px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={row.enabled}
              disabled={disabled}
              onChange={(event) => patch(day, { enabled: event.target.checked })}
            />
            {schedule.days[day]}
          </label>
          <label className="sr-only" htmlFor={`schedule-start-${day}`}>
            {schedule.start} {schedule.days[day]}
          </label>
          <input
            id={`schedule-start-${day}`}
            type="time"
            value={row.start}
            disabled={disabled || !row.enabled}
            onChange={(event) => patch(day, { start: event.target.value })}
            className="input h-9 w-28 text-[12px] disabled:opacity-50"
          />
          <span className="text-[11px] text-ink-soft">{schedule.to}</span>
          <label className="sr-only" htmlFor={`schedule-end-${day}`}>
            {schedule.end} {schedule.days[day]}
          </label>
          <input
            id={`schedule-end-${day}`}
            type="time"
            value={row.end}
            disabled={disabled || !row.enabled}
            onChange={(event) => patch(day, { end: event.target.value })}
            className="input h-9 w-28 text-[12px] disabled:opacity-50"
          />
        </div>
      ))}
    </div>
  );
}
