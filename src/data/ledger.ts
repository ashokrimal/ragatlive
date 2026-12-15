/**
 * The public money ledger on /support.
 *
 * Money in comes from two places:
 * - approved payment reports in the database (`sponsor_reports`), so every
 *   payment the owner confirmed is tracked without a second hand edit;
 * - `LEDGER_INCOME`, for a payment that never went through the form (for
 *   example a GitHub Sponsors payout). Keep this list empty until a real
 *   payment arrived; never add an example or an estimate.
 *
 * Money out is `LEDGER_EXPENSES`. Add one line per paid bill, after the money
 * left the account, with the date, the kind of cost and the rupee amount that
 * the receipt shows.
 *
 * A donor name is shown only when the donor chose to be listed in the report.
 * A report with no name shows as anonymous and has no link.
 */

export type LedgerCostKind = "hosting" | "messaging" | "domain" | "other";

/** The order the cost groups and the three cost cards use. */
export const LEDGER_COST_KINDS: LedgerCostKind[] = [
  "hosting",
  "messaging",
  "domain",
  "other",
];

/** A bill paid from support money. Edit only with a real, paid bill. */
export interface LedgerExpense {
  id: string;
  /** Date the money left the account, as YYYY-MM-DD. */
  date: string;
  kind: LedgerCostKind;
  /** What the bill paid for. Shown when `kind` is "other". */
  note?: string;
  /** Rupees paid. */
  amount: number;
}

/** A payment that did not come through the /support report form. */
export interface LedgerIncome {
  id: string;
  /** Date the money arrived, as YYYY-MM-DD. */
  date: string;
  /** One of `SPONSOR_METHODS`, for example "github". */
  method: string;
  /** Rupees received. */
  amount: number;
  /** Public name, only when the donor agreed to be listed. */
  name?: string | null;
  /** Optional link for the public name. Ignored when there is no name. */
  url?: string | null;
}

/** Money out. Add a line here only after the bill is paid. */
export const LEDGER_EXPENSES: LedgerExpense[] = [];

/** Money in that did not come through the report form. */
export const LEDGER_INCOME: LedgerIncome[] = [];

/**
 * Locale keys for the payment methods in a ledger line. The keys live under
 * `support` in the locale files.
 */
export const LEDGER_METHOD_KEYS = {
  esewa: "reportMethodEsewa",
  khalti: "reportMethodKhalti",
  connectips: "reportMethodConnectips",
  "global-ime": "reportMethodGlobalIme",
  github: "reportMethodGithub",
  kofi: "reportMethodKofi",
  other: "reportMethodOther",
} as const;

export interface LedgerReportLike {
  id: string;
  method: string;
  amount: number | null;
  donorName: string | null;
  reportedOn: string;
}

export interface LedgerIncomeRow {
  id: string;
  date: string;
  method: string;
  amount: number;
  /** Public name the donor agreed to, or null for anonymous. */
  name: string | null;
  /** Link for the public name, or null. Never set for an anonymous line. */
  url: string | null;
}

export interface LedgerExpenseRow {
  id: string;
  date: string;
  kind: LedgerCostKind;
  note: string | null;
  amount: number;
}

export interface LedgerSummary {
  year: number;
  incomeRows: LedgerIncomeRow[];
  expenseRows: LedgerExpenseRow[];
  /** Money in during `year`. */
  yearIncome: number;
  /** Money out during `year`. */
  yearExpense: number;
  /** All money in minus all money out, all time. */
  balance: number;
  /** Money out for each cost kind, all time. */
  paidByKind: Record<LedgerCostKind, number>;
  isEmpty: boolean;
}

function cleanName(value: string | null | undefined): string | null {
  const name = (value ?? "").trim();
  return name.length > 0 ? name : null;
}

function safeHttpUrl(value: string | null | undefined): string | null {
  const url = (value ?? "").trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}

function isPositiveAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/**
 * Turn approved payment reports into money-in lines. A report with no amount
 * is skipped: the ledger never guesses an amount.
 */
export function incomeFromReports(
  reports: LedgerReportLike[],
): LedgerIncome[] {
  return reports
    .filter((report) => isPositiveAmount(report.amount))
    .map((report) => ({
      id: report.id,
      date: report.reportedOn,
      method: report.method,
      amount: report.amount as number,
      name: report.donorName,
      url: null,
    }));
}

function byDateDesc(a: { date: string; id: string }, b: { date: string; id: string }) {
  return b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
}

/**
 * Build the ledger view for one year: the rows, the year totals, the balance
 * and the total paid for each cost kind.
 */
export function buildLedger(
  incomes: LedgerIncome[],
  expenses: LedgerExpense[],
  year: number,
): LedgerSummary {
  const incomeRows: LedgerIncomeRow[] = incomes
    .filter((entry) => isPositiveAmount(entry.amount))
    .map((entry) => {
      const name = cleanName(entry.name);
      return {
        id: entry.id,
        date: entry.date,
        method: entry.method,
        amount: entry.amount,
        name,
        url: name ? safeHttpUrl(entry.url) : null,
      };
    })
    .sort(byDateDesc);

  const expenseRows: LedgerExpenseRow[] = expenses
    .filter((entry) => isPositiveAmount(entry.amount))
    .map((entry) => ({
      id: entry.id,
      date: entry.date,
      kind: entry.kind,
      note: (entry.note ?? "").trim() || null,
      amount: entry.amount,
    }))
    .sort(byDateDesc);

  const prefix = `${year}-`;
  const yearIncome = incomeRows
    .filter((row) => row.date.startsWith(prefix))
    .reduce((sum, row) => sum + row.amount, 0);
  const yearExpense = expenseRows
    .filter((row) => row.date.startsWith(prefix))
    .reduce((sum, row) => sum + row.amount, 0);
  const totalIncome = incomeRows.reduce((sum, row) => sum + row.amount, 0);
  const totalExpense = expenseRows.reduce((sum, row) => sum + row.amount, 0);

  const paidByKind: Record<LedgerCostKind, number> = {
    hosting: 0,
    messaging: 0,
    domain: 0,
    other: 0,
  };
  for (const row of expenseRows) paidByKind[row.kind] += row.amount;

  return {
    year,
    incomeRows,
    expenseRows,
    yearIncome,
    yearExpense,
    balance: totalIncome - totalExpense,
    paidByKind,
    isEmpty: incomeRows.length === 0 && expenseRows.length === 0,
  };
}
