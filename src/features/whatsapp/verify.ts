import { markPhoneVerifiedFromChannel, verifyWhatsAppToken } from "@/server/db";
import { sendWhatsAppText } from "./client";

/**
 * A donor sent `VERIFY <token>` from their phone. Meta gives the sender's
 * number, so a token that matches the number in the form proves it.
 */
export async function handleWhatsAppVerification(
  sender: string,
  token: string,
): Promise<void> {
  const outcome = await verifyWhatsAppToken(token, sender);

  if (outcome.ok) {
    await markPhoneVerifiedFromChannel(sender);
    await sendWhatsAppText(
      sender,
      "✅ Phone verified. Go back to the RagatLive donor form. Your verified badge and the donor directory are now available.",
    );
    return;
  }

  const message =
    outcome.reason === "wrong-phone"
      ? "This link belongs to a different number. Enter your number in the RagatLive form and start again."
      : outcome.reason === "used"
        ? "This verification link was already used. Start again from the RagatLive donor form."
        : "This verification link is invalid or expired. Start again from the RagatLive donor form.";
  await sendWhatsAppText(sender, message);
}
