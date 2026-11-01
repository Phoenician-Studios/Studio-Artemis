// Grants the `admin` custom claim to an existing user.
//
//   Emulators:    FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9399 FIRESTORE_EMULATOR_HOST=127.0.0.1:8380 npm run set-admin -- you@example.com
//   Real project: set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (e.g. in .env.local), then npm run set-admin -- you@example.com
import { z } from "zod";
import { getAuthService } from "@/lib/services/auth-service";

const main = async () => {
  const email = z.email().safeParse(process.argv[2]);
  if (!email.success) {
    console.error("Usage: npm run set-admin -- <email>");
    process.exit(1);
  }

  const uid = await getAuthService().grantAdmin(email.data);
  console.log(
    `Granted admin to ${email.data} (${uid}). Existing sessions were ended; sign in again to use it.`,
  );
};

// The package is CommonJS, so tsx can't run top-level await here.
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
