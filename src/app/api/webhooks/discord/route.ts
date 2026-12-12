import { NextResponse } from "next/server";

import { claimWhatsAppMessage } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import {
  handleDiscordInteraction,
  isNepaliDiscordInteraction,
  type DiscordInteraction,
} from "@/features/discord/interactions";
import {
  DISCORD_SIGNATURE_HEADER,
  DISCORD_TIMESTAMP_HEADER,
  timestampIsFresh,
  verifyDiscordSignature,
} from "@/features/discord/verify";
import { recordWebhookError } from "@/server/metrics";

export const dynamic = "force-dynamic";

/** Discord interaction types. */
const PING = 1;
const APPLICATION_COMMAND = 2;

/**
 * Discord interactions endpoint.
 *
 * Discord sends slash commands here and signs every delivery with the app's
 * Ed25519 key. Without `DISCORD_PUBLIC_KEY` the route fails closed with 503;
 * a bad signature or an old timestamp gets 401. The interaction id is recorded
 * so a Discord retry cannot post the same request twice.
 */
export async function POST(request: Request) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    console.error(
      "[ragatlive] DISCORD_PUBLIC_KEY is not set; refusing an unverified interaction",
    );
    return NextResponse.json(
      {
        error: "Discord is not configured.",
        hint: "Set DISCORD_PUBLIC_KEY and point the app at this URL.",
      },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get(DISCORD_SIGNATURE_HEADER);
  const timestamp = request.headers.get(DISCORD_TIMESTAMP_HEADER);

  if (
    !timestampIsFresh(timestamp) ||
    !verifyDiscordSignature(rawBody, signature, timestamp, publicKey)
  ) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteraction;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (interaction.type === PING) {
    return NextResponse.json({ type: 1 });
  }

  if (interaction.type !== APPLICATION_COMMAND) {
    return NextResponse.json({ error: "Unsupported interaction." }, { status: 400 });
  }

  if (!(await claimWhatsAppMessage(`discord:${interaction.id}`))) {
    return NextResponse.json({ error: "Duplicate interaction." }, { status: 409 });
  }

  const user = interaction.member?.user ?? interaction.user;
  if (user?.id) {
    const allowed = await rateLimit(`discord:${user.id}`, {
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    if (!allowed.allowed) {
      return NextResponse.json({
        type: 4,
        data: {
          content: isNepaliDiscordInteraction(interaction)
            ? "धेरै आदेशहरू। पछि फेरि प्रयास गर्नुहोस्।"
            : "Too many commands. Try again later.",
        },
      });
    }
  }

  const origin = new URL(request.url).origin;
  try {
    const content = await handleDiscordInteraction(interaction, origin);
    return NextResponse.json({ type: 4, data: { content } });
  } catch (error) {
    recordWebhookError("DISCORD", {
      reference: interaction.id,
      command: interaction.data?.name ?? null,
      error: error as Error,
    });
    console.error("[ragatlive] Discord interaction failed", {
      interactionId: interaction.id,
      command: interaction.data?.name,
      error: (error as Error).message,
    });
    return NextResponse.json({
      type: 4,
      data: {
        content: isNepaliDiscordInteraction(interaction)
          ? "केही गडबड भयो। फेरि प्रयास गर्नुहोस्।"
          : "Something went wrong. Please try again.",
      },
    });
  }
}
