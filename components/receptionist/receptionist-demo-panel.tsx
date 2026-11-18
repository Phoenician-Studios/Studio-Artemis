import { connection } from "next/server";
import { VoiceCallPanel } from "@/components/receptionist/voice-call-panel";
import { isReceptionistDemoAvailable } from "@/lib/services/receptionist-service";

// Waits for a request so the key is read at runtime, not frozen into the
// prerendered page: adding ANTHROPIC_API_KEY turns the demo on without a build.
export const ReceptionistDemoPanel = async () => {
  await connection();
  return <VoiceCallPanel available={isReceptionistDemoAvailable()} />;
};
