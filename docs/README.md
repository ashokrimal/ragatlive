# Documentation

Start with the [README](../README.md) for what the project does and how to run
it, [CONTRIBUTING.md](../CONTRIBUTING.md) before opening a pull request, and
[SECURITY.md](../SECURITY.md) for reporting a vulnerability.

| Document | What it covers |
| --- | --- |
| [../DEVELOPERS.md](../DEVELOPERS.md) | Setup, environment variables, architecture, API reference and development rules. |
| [team.md](team.md) | Every team role, the work rules, how to join and how sponsorship works. |
| [limitations.md](limitations.md) | Technical limits, readiness checklist and admin notes moved from the public Limitations page. |
| [backups.md](backups.md) | Database backup plan, manual backup script, restore drill and retention rules. |
| [whatsapp-setup.md](whatsapp-setup.md) | Set up the Meta app, token, app secret, webhook and alert templates. |
| [healthcare-integration.md](healthcare-integration.md) | Design note for hospital confirmation and blood-bank stock integration; privacy risks and open questions. |
| [recruitment.md](recruitment.md) | Short posts to find volunteers, partners and sponsors. |
| [adding-a-language.md](adding-a-language.md) | Add a new interface language: registry, dictionary, picker, tests. |
| [adding-a-country.md](adding-a-country.md) | Add a new country pack: districts, cities, phone rules, labels, tests. |
| [extending-features.md](extending-features.md) | Add a page, API route, bot channel, cron job, database table, env var or test. |
| [../ACCESSIBILITY.md](../ACCESSIBILITY.md) | Accessibility target, current support, known gaps and the rules for UI changes. |
| [reference.md](reference.md) | The original project blueprint: problem statement, architecture, data model, screens and workflows. Useful background, not a promise of what is implemented today. |

## How to keep these docs current

- Change the code and the matching doc in the same pull request.
- If you add a new extension point, add a short section to
  [extending-features.md](extending-features.md) with the files to touch and a
  checklist.
- If a file path or command changes, search these docs for the old path and
  update every match.
- Keep each page short. Link to the code instead of copying it.
- Update the "Last reviewed" date at the bottom of the page you changed.

## Where things live

| Area | Path |
| --- | --- |
| Pages and API routes | `src/app/` |
| Shared UI components | `src/components/` |
| Interface text and languages | `src/shared/i18n/` |
| Bot transports and parsers | `src/features/` |
| Server logic, database, auth | `src/server/` |
| Shared rules (blood, donors, contributors) | `src/shared/` |
| Country packs (districts, cities, phone rules) | `src/data/countries/` |
| SQL migrations | `migrations/` |
| Tests | `tests/` |
| Scripts | `scripts/` |

Last reviewed: 2026-12-19
