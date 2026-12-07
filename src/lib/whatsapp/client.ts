const GRAPH_VERSION = "v22.0";

export interface WhatsAppSendResult {
  ok: boolean;
  /** Meta's message id (`wamid...`), present only when the send was accepted. */
  messageId: string | null;
}

/** Send a plain text WhatsApp message through the Meta Cloud API. */
export async function sendWhatsAppText(to: string, body: string): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.info("[ragatlive] WhatsApp credentials missing; reply not sent:", body);
    return false;
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/[^\d]/g, ""),
          type: "text",
          text: { preview_url: true, body },
        }),
      },
    );
    if (!response.ok) {
      console.error(
        "[ragatlive] WhatsApp send failed",
        response.status,
        await response.text(),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[ragatlive] WhatsApp send error", error);
    return false;
  }
}

/**
 * Send an approved template message. Business-initiated messages — donor
 * alerts to people who never messaged us first — are only allowed by Meta as a
 * pre-approved template, never as free text.
 *
 * The returned message id is what a later `statuses` callback carries, so the
 * caller can record delivered/failed against the right donor.
 */
export async function sendWhatsAppTemplate(
  to: string,
  template: string,
  language: string,
  bodyParams: string[],
): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.info(
      `[ragatlive] WhatsApp credentials missing; template "${template}" not sent to`,
      to.replace(/\d(?=\d{2})/g, "*"),
    );
    return { ok: false, messageId: null };
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/[^\d]/g, ""),
          type: "template",
          template: {
            name: template,
            language: { code: language },
            components: [
              {
                type: "body",
                parameters: bodyParams.map((text) => ({
                  type: "text",
                  text,
                })),
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      console.error(
        "[ragatlive] WhatsApp template send failed",
        response.status,
        await response.text(),
      );
      return { ok: false, messageId: null };
    }

    const payload = (await response.json().catch(() => null)) as {
      messages?: Array<{ id?: string }>;
    } | null;

    return { ok: true, messageId: payload?.messages?.[0]?.id ?? null };
  } catch (error) {
    console.error("[ragatlive] WhatsApp template send error", error);
    return { ok: false, messageId: null };
  }
}

/**
 * Send an interactive reply-button message. Meta allows up to 3 buttons, each
 * with a title of at most 20 characters. Returns false when the API rejects it
 * (or credentials are missing), so callers can fall back to plain text.
 */
export async function sendWhatsAppButtons(
  to: string,
  body: string,
  buttons: Array<{ id: string; title: string }>,
): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.info(
      "[ragatlive] WhatsApp credentials missing; buttons not sent to",
      to.replace(/\d(?=\d{2})/g, "*"),
    );
    return false;
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/[^\d]/g, ""),
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: body },
            action: {
              buttons: buttons.slice(0, 3).map((button) => ({
                type: "reply",
                reply: {
                  id: button.id.slice(0, 256),
                  title: button.title.slice(0, 20),
                },
              })),
            },
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      console.error(
        "[ragatlive] WhatsApp button send failed",
        response.status,
        await response.text(),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[ragatlive] WhatsApp button send error", error);
    return false;
  }
}