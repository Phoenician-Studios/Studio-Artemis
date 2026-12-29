import "server-only";
import { checkBotId } from "botid/server";
import { clientEnv } from "@/lib/env";

// Asks Vercel BotID about the current request. If the check itself fails, the
// request goes through: losing a real customer's message is worse than letting
// a bot reach the honeypot and rate limits behind this.
export const isBotRequest = async (): Promise<boolean> => {
  if (!clientEnv.NEXT_PUBLIC_BOT_PROTECTION) return false;

  try {
    return (await checkBotId()).isBot;
  } catch (error) {
    console.error("The bot check failed; letting the request through.", error);
    return false;
  }
};
