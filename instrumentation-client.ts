import { initBotId } from "botid/client/core";
import { clientEnv } from "@/lib/env";
import { botProtectedRoutes } from "@/lib/security/bot-protected-routes";

if (clientEnv.NEXT_PUBLIC_BOT_PROTECTION) {
  initBotId({ protect: botProtectedRoutes });
}
