export interface LimitationItem {
  title: string;
  body: string;
  issue: number | null;
}

export interface ChecklistItem {
  label: string;
  status: "done" | "partial" | "missing";
  issue: number | null;
}

export interface LimitationsDict {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  emergencyTitle: string;
  emergencyBody: string;
  emergencyBloodBanks: string;
  emergencyPost: string;
  worksTitle: string;
  works: string[];
  limitedTitle: string;
  limitedIntro: string;
  limited: LimitationItem[];
  notReadyTitle: string;
  notReadyIntro: string;
  notReady: LimitationItem[];
  checklistTitle: string;
  checklistIntro: string;
  checklist: ChecklistItem[];
  statusDone: string;
  statusPartial: string;
  statusMissing: string;
  issueLink: string;
  note: string;
  openIssues: string;
}
