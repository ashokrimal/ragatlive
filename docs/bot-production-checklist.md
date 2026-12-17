# Bot production checklist

Each channel has a named owner from the team roles in `docs/team.md`.

## WhatsApp

Owner: Bot maintainer — WhatsApp.

- [ ] Meta app, phone number and webhook are healthy.
- [ ] `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` and `WHATSAPP_BOT_NUMBER` are set.
- [ ] Approved alert template name and language are set.
- [ ] Webhook signature check passes.
- [ ] Test message creates a request.
- [ ] Compatible donor gets an alert.
- [ ] Failed sends are recorded and retried by the retry-alerts cron.
- [ ] Donor `STOP` pauses all channels.
- [ ] Daily alert cap and quiet hours are respected.

## Telegram

Owner: Bot maintainer — Telegram.

- [ ] `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` are set.
- [ ] Webhook is registered and `/api/health` shows no Telegram error.
- [ ] Test message creates a request.
- [ ] Compatible donor gets an alert.
- [ ] Donor `STOP` pauses all channels.
- [ ] Daily alert cap and quiet hours are respected.

## Discord

Owner: Bot maintainer — Discord.

- [ ] `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` and `DISCORD_APPLICATION_ID` are set.
- [ ] Slash commands are registered.
- [ ] Interaction signature check passes.
- [ ] Test message creates a request.
- [ ] Compatible donor gets an alert.
- [ ] Donor `STOP` pauses all channels.
- [ ] Daily alert cap and quiet hours are respected.
