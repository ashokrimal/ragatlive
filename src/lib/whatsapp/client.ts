const GRAPH_VERSION = "v22.0";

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
