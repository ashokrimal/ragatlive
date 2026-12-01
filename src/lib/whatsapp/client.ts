const GRAPH_VERSION = "v26.0";

interface MetaApiError {
  error?: { message?: string; code?: number; type?: string; fbtrace_id?: string };
}

interface MetaSendResponse {
  messages?: Array<{ id: string; message_status?: string }>;
}

async function sendPayload(to: string, payload: Record<string, unknown>): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.warn("[ragatlive] WhatsApp credentials are not configured; outbound message skipped.");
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
          recipient_type: "individual",
          to: to.replace(/[^\d]/g, ""),
          ...payload,
        }),
        signal: AbortSignal.timeout(12_000),
      },
    );

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as MetaApiError;
      console.error("[ragatlive] WhatsApp API request failed", {
        status: response.status,
        code: error.error?.code,
        type: error.error?.type,
        trace: error.error?.fbtrace_id,
      });
      return false;
    }

    const result = (await response.json()) as MetaSendResponse;
    return Boolean(result.messages?.[0]?.id);
  } catch (error) {
    console.error(
      "[ragatlive] WhatsApp send failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return false;
  }
}

export async function sendTextMessage(to: string, body: string): Promise<boolean> {
  return sendPayload(to, {
    type: "text",
    text: { preview_url: true, body },
  });
}

/** Backwards-compatible name used by existing webhook and bot handlers. */
export const sendWhatsAppText = sendTextMessage;

export interface ReplyButton {
  id: string;
  title: string;
}

export async function sendReplyButtons(
  to: string,
  body: string,
  buttons: ReplyButton[],
  footer?: string,
): Promise<boolean> {
  if (buttons.length < 1 || buttons.length > 3) {
    throw new Error("WhatsApp reply messages require between 1 and 3 buttons.");
  }
  return sendPayload(to, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body.slice(0, 1024) },
      ...(footer ? { footer: { text: footer.slice(0, 60) } } : {}),
      action: {
        buttons: buttons.map((button) => ({
          type: "reply",
          reply: { id: button.id.slice(0, 256), title: button.title.slice(0, 20) },
        })),
      },
    },
  });
}

export interface ListRow {
  id: string;
  title: string;
  description?: string;
}

export interface ListSection {
  title: string;
  rows: ListRow[];
}

export async function sendListMessage(
  to: string,
  body: string,
  buttonText: string,
  sections: ListSection[],
  footer?: string,
): Promise<boolean> {
  const rowCount = sections.reduce((total, section) => total + section.rows.length, 0);
  if (!rowCount || rowCount > 10 || sections.some((section) => section.rows.length > 10)) {
    throw new Error("WhatsApp list messages support 1 to 10 rows in total.");
  }
  return sendPayload(to, {
    type: "interactive",
    interactive: {
      type: "list",
      body: { text: body.slice(0, 1024) },
      ...(footer ? { footer: { text: footer.slice(0, 60) } } : {}),
      action: {
        button: buttonText.slice(0, 20),
        sections: sections.map((section) => ({
          title: section.title.slice(0, 24),
          rows: section.rows.map((row) => ({
            id: row.id.slice(0, 200),
            title: row.title.slice(0, 24),
            ...(row.description ? { description: row.description.slice(0, 72) } : {}),
          })),
        })),
      },
    },
  });
}
