import { pendingTranslations } from "../src/shared/i18n";

const pending = pendingTranslations().filter((entry) => entry.keys.length > 0);

if (pending.length === 0) {
  console.log("No pending translations.");
  process.exit(0);
}

console.log("## Pending translations");
console.log("");
for (const entry of pending) {
  console.log(`### ${entry.label} (${entry.lang}) — ${entry.keys.length} keys`);
  console.log("");
  for (const key of entry.keys) console.log(`- \`${key}\``);
  console.log("");
}
console.log(
  "Translate the values in `src/shared/i18n/locales/` and run `npm run i18n:pending` again.",
);
