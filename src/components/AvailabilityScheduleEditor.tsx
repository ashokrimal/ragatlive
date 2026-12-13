"use client";

import type { AvailabilitySchedule } from "@/shared/availability";
import { normalizeSchedule, parseClockTime } from "@/shared/availability";
import { useLang } from "./LanguageProvider";

export interface ScheduleWindowRow {
  start: string;
  end: string;
}

/**
 * One day in the editor. A day can hold several windows (the bot accepts
 * e.g. `Mon 09:00-12:00, Mon 14:00-18:00`), so `windows` is the authoritative
 * list when present. `enabled`/`start`/`end` mirror the first window and
 * keep the previous single-window shape working for callers that build
 * rows by hand without `windows`.
 */
export interface DayScheduleRow {
  enabled: boolean;
  start: string;
  end: string;
  windows?: ScheduleWindowRow[];
}

function dayRow(
  windows: ScheduleWindowRow[],
  fallbackStart = "09:00",
  fallbackEnd = "17:00",
): DayScheduleRow {
  return {
    enabled: windows.length > 0,
    start: windows[0]?.start ?? fallbackStart,
    end: windows[0]?.end ?? fallbackEnd,
    windows: windows.map((window) => ({ ...window })),
  };
}

function rowWindows(row: DayScheduleRow): ScheduleWindowRow[] {
  if (row.windows !== undefined) return row.windows;
  return row.enabled ? [{ start: row.start, end: row.end }] : [];
}

export function emptyWeek(start = "09:00", end = "17:00"): DayScheduleRow[] {
  return Array.from({ length: 7 }, () => dayRow([], start, end));
}

export function scheduleToRows(
  schedule?: AvailabilitySchedule | null,
): DayScheduleRow[] {
  const byDay: ScheduleWindowRow[][] = Array.from({ length: 7 }, () => []);
  // normalizeSchedule drops invalid windows and orders same-day windows
  // by start. An end of "24:00" is kept verbatim (not 23:59) so an untouched
  // end-of-day window round-trips losslessly; <input type="time"> may
  // display it blank, but the state value stays "24:00" until edited.
  for (const window of normalizeSchedule(schedule ?? [])) {
    if (!Number.isInteger(window.day) || window.day < 0 || window.day > 6) continue;
    byDay[window.day].push({
      start: window.start || "09:00",
      end: window.end || "17:00",
    });
  }
  return byDay.map((windows) => dayRow(windows));
}

export function rowsToSchedule(rows: DayScheduleRow[]): AvailabilitySchedule {
  const out: AvailabilitySchedule = [];
  rows.forEach((row, day) => {
    for (const window of rowWindows(row)) {
      out.push({ day, start: window.start, end: window.end });
    }
  });
  return out;
}

export function scheduleRowsValid(rows: DayScheduleRow[]): boolean {
  return rows.every((row) =>
    rowWindows(row).every((window) => {
      const start = parseClockTime(window.start);
      const end = parseClockTime(window.end, true);
      return start !== null && end !== null && start < end;
    }),
  );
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

  function patchDay(day: number, windows: ScheduleWindowRow[]) {
    onChange(
      value.map((row, index) =>
        index === day ? dayRow(windows, row.start, row.end) : row,
      ),
    );
  }

  function patchWindow(
    day: number,
    index: number,
    changes: Partial<ScheduleWindowRow>,
  ) {
    patchDay(
      day,
      rowWindows(value[day]).map((window, i) =>
        i === index ? { ...window, ...changes } : window,
      ),
    );
  }

  return (
    <div className="space-y-1.5" aria-label={schedule.title}>
      {value.map((row, day) => {
        const windows = rowWindows(row);
        return (
          <div
            key={day}
            className="rounded-lg border border-line bg-paper px-3 py-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-8 min-w-24 items-center gap-2 text-[12px] font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={windows.length > 0}
                  disabled={disabled}
                  onChange={(event) =>
                    patchDay(
                      day,
                      event.target.checked
                        ? [{ start: "09:00", end: "17:00" }]
                        : [],
                    )
                  }
                />
                {schedule.days[day]}
              </label>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  patchDay(day, [
                    ...windows,
                    { start: "09:00", end: "17:00" },
                  ])
                }
                className="text-[11px] font-semibold text-blood disabled:opacity-50"
              >
                + {schedule.addWindow}
              </button>
            </div>
            {windows.map((window, index) => (
              <div
                key={index}
                className="mt-1.5 flex flex-wrap items-center gap-2 pl-6"
              >
                <label
                  className="sr-only"
                  htmlFor={`schedule-start-${day}-${index}`}
                >
                  {schedule.start} {schedule.days[day]}
                </label>
                <input
                  id={`schedule-start-${day}-${index}`}
                  type="time"
                  value={window.start}
                  disabled={disabled}
                  onChange={(event) =>
                    patchWindow(day, index, { start: event.target.value })
                  }
                  className="input h-9 w-28 text-[12px] disabled:opacity-50"
                />
                <span className="text-[11px] text-ink-soft">{schedule.to}</span>
                <label
                  className="sr-only"
                  htmlFor={`schedule-end-${day}-${index}`}
                >
                  {schedule.end} {schedule.days[day]}
                </label>
                {/* <input type="time"> cannot show 24:00; show 23:59 for
                    an end-of-day window. The state keeps 24:00 until edited. */}
                <input
                  id={`schedule-end-${day}-${index}`}
                  type="time"
                  value={window.end === "24:00" ? "23:59" : window.end}
                  disabled={disabled}
                  onChange={(event) =>
                    patchWindow(day, index, { end: event.target.value })
                  }
                  className="input h-9 w-28 text-[12px] disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`${schedule.removeWindow} ${schedule.days[day]}`}
                  onClick={() =>
                    patchDay(
                      day,
                      windows.filter((_, i) => i !== index),
                    )
                  }
                  className="text-[12px] font-semibold text-blood disabled:opacity-50"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
