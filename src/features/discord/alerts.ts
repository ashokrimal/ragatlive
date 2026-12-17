const DISCORD_API = "https://discord.com/api/v10";

export interface AlertableRequest {
  bloodGroup: string;
  component?: string;
  unitsNeeded: number;
  hospitalName: string;
  city: string;
  district?: string;
  shortCode: string;
  urgency?: string;
}

export function discordAlertText(request: AlertableRequest, origin: string): string {
  const units = `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""}`;
  const place = request.district
    ? `${request.hospitalName}, ${request.city} (${request.district})`
    : `${request.hospitalName}, ${request.city}`;

  const component =
    request.component === "PLATELETS" || request.component === "PLASMA"
      ? request.component.toLowerCase()
      : null;
  const need = component ? `${units} of ${component} needed` : `${units} needed`;
  const lines = [`🩸 **${request.bloodGroup} · ${need}**`, place];
  if (request.urgency === "CRITICAL") {
    lines.push("Critical — needed as soon as possible.");
  }
  lines.push("", `Live page: ${origin}/r/${request.shortCode}`, "Reply to this message if you can donate.");
  return lines.join("\n");
}

export async function sendDiscordMessage(
  discordUserId: string | null | undefined,
  text: string,
): Promise<boolean> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token || !discordUserId) return false;

  try {
    const channelResponse = await fetch(`${DISCORD_API}/users/@me/channels`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ recipient_id: discordUserId }),
    });
    if (!channelResponse.ok) return false;
    const channel = (await channelResponse.json()) as { id?: string };
    if (!channel.id) return false;

    const messageResponse = await fetch(
      `${DISCORD_API}/channels/${channel.id}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content: text }),
      },
    );
    return messageResponse.ok;
  } catch {
    return false;
  }
}

export async function sendDiscordAlert(
  discordUserId: string | null | undefined,
  request: AlertableRequest,
  origin: string,
): Promise<boolean> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token || !discordUserId) return false;

  try {
    const channelResponse = await fetch(`${DISCORD_API}/users/@me/channels`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ recipient_id: discordUserId }),
    });
    if (!channelResponse.ok) return false;
    const channel = (await channelResponse.json()) as { id?: string };
    if (!channel.id) return false;

    const messageResponse = await fetch(
      `${DISCORD_API}/channels/${channel.id}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content: discordAlertText(request, origin) }),
      },
    );
    return messageResponse.ok;
  } catch {
    return false;
  }
}
