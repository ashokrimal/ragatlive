# WhatsApp bot setup

This guide turns an empty Meta account into a working RagatLive WhatsApp bot.
It is for the WhatsApp bot maintainer. Do not put any secret in a file that is
committed to the repository.

The website needs five secret values and one display number:

| Variable | What it is |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Token that lets the site send messages |
| `WHATSAPP_PHONE_NUMBER_ID` | ID of the bot phone number, not the number itself |
| `WHATSAPP_APP_SECRET` | App secret from Meta, used to verify incoming messages |
| `WHATSAPP_VERIFY_TOKEN` | A random string you invent, used once during webhook setup |
| `WHATSAPP_BOT_NUMBER` | The public number with country code, for example `9779800000000` |
| `WHATSAPP_ALERT_TEMPLATE` | Optional template name for donor alerts |
| `WHATSAPP_ALERT_TEMPLATE_LANG` | Optional template language, for example `en` |
| `WHATSAPP_RENEWAL_TEMPLATE` | Optional approved template for the pre-expiry renew reminder |
| `WHATSAPP_RENEWAL_TEMPLATE_LANG` | Renewal template language, for example `en` |

## 1. Create the Meta app

1. Go to <https://developers.facebook.com/> and log in with the Facebook account
   that will own the bot.
2. Open **My Apps → Create app**.
3. Choose **Business** as the use case, give the app a name, and select the
   business portfolio. If you have no portfolio, create one.
4. In the app dashboard, find **WhatsApp** and click **Set up**.
5. Meta creates a test number and a temporary token. A test number can send
   messages only to numbers you add under **API setup → To**.

## 2. Collect the values

On **WhatsApp → API setup**:

- **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
- **Temporary access token** works for 24 hours. Use it only for a first test.
- **WhatsApp Business Account ID** is not needed by this project.

On **App settings → Basic**:

- **App secret** → `WHATSAPP_APP_SECRET`. Click **Show** and copy it.
  This is not the verify token and not the access token.

Create your own verify token, for example with `openssl rand -hex 16`, and keep
it as `WHATSAPP_VERIFY_TOKEN`. You will type it into Meta in step 4.

## 3. Create a permanent access token

The temporary token expires. For a live bot:

1. Open **Business settings → Users → System users**.
2. Create a system user with the **Admin** role.
3. Click **Add assets** and give the system user the app and the WhatsApp
   account.
4. Click **Generate new token**, choose the app, and select the permissions
   `whatsapp_business_messaging` and `whatsapp_business_management`.
5. Copy the token once. It is shown only one time. This is
   `WHATSAPP_ACCESS_TOKEN`.

Store the token in the deployment settings (Vercel → Project → Settings →
Environment Variables) and, for local work, in `.env.local`. Never in Git.

## 4. Connect the webhook

The site receives messages at:

```text
https://<your-site>/api/webhooks/whatsapp
```

1. Open **WhatsApp → Configuration**.
2. Click **Edit** next to Webhook and enter the URL above.
3. Enter the same `WHATSAPP_VERIFY_TOKEN` value.
4. Click **Verify and save**. Meta sends a `GET` request. The site answers with
   the challenge only when the token matches.
5. Under **Webhook fields**, subscribe to **messages**.
6. If Meta shows an error, check that `WHATSAPP_VERIFY_TOKEN` is set in the
   deployment and redeploy.

The site rejects an incoming message that does not carry a valid
`X-Hub-Signature-256` header. That signature is built with
`WHATSAPP_APP_SECRET`. If the secret is missing, the webhook answers `503` and
does not trust the caller.

## 5. Add the bot number page value

`WHATSAPP_BOT_NUMBER` is the number a person should message, in international
format with digits only, for example `9779800000000`. The `/whatsapp` page and
`/bots` page use it to build the chat link. If it is wrong, the buttons open
the wrong chat. Use a real number that a donor in Nepal can message. A test
number in the US `+1 555` range is rejected, and the WhatsApp channel then
stays hidden and reads as not connected.

## 6. Donor alert templates

The site can send a donor alert outside the 24-hour reply window only with an
approved template.

1. Open **WhatsApp → Account tools → Message templates**.
2. Create a template in the Utility category with the request details.
3. Wait for approval.
4. Put the template name in `WHATSAPP_ALERT_TEMPLATE` and its language in
   `WHATSAPP_ALERT_TEMPLATE_LANG`.

Without a template, alerts inside an open conversation still work, and alerts
outside it fail.

### Renewal reminder template

The pre-expiry reminder is a business-initiated message, so it needs its own
approved Utility template. Create a template with these three body parameters,
in order:

1. The request code, for example `R49GNP7EH`.
2. The time left, for example `2 hours`.
3. The one-time renew link.

For example:

> Your blood request {{1}} expires in about {{2}}. If blood is still needed,
> renew it for 24 hours here: {{3}}

Put the template name in `WHATSAPP_RENEWAL_TEMPLATE` and its language in
`WHATSAPP_RENEWAL_TEMPLATE_LANG`. A Telegram requester gets a plain message
and does not need a template. If neither a renewal template nor Telegram is
configured, the sweep claims nothing and sends nothing.

## 7. Test it

1. Deploy with all the values set.
2. Open `/api/health`. The WhatsApp check must say `configured: true`.
3. Add your own phone number as a test recipient in **API setup**.
4. Send the bot a message, for example:

   ```text
   need 2 units B+ at Lumbini Hospital, Butwal, 9800000000
   ```

5. Check that the request appears on the live board and on `/r/<code>`.
6. Register a donor with a matching group and district, create a second
   request, and check that the donor gets an alert.
7. Send `status` and `done` and check that the request changes state.

## Common errors

| Symptom | Likely cause |
| --- | --- |
| Webhook verification fails | `WHATSAPP_VERIFY_TOKEN` is missing or different from Meta |
| `503` on a message | `WHATSAPP_APP_SECRET` is not set, or the app was not redeployed |
| `401` on a message | The app secret does not match the app that signed the message |
| `131030` from Meta | The recipient is not added as a test number while the app is in development |
| Message sends, no reply | The webhook is not subscribed to the `messages` field |
| Alert fails outside 24 hours | No approved template, or the template name or language is wrong |
| `/api/health` says not configured | One of the four required values is empty |

## Safety rules

- Never paste a token, app secret or verify token into an issue, a screenshot,
  a chat or a commit.
- If a token leaks, revoke it in **Business settings → System users** and make a
  new one. Then update the deployment secret.
- Test with your own number first. Do not test with a real patient.

---

Last reviewed: 2026-12-16
