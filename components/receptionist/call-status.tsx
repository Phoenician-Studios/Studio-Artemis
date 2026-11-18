import type { VoiceCallStatus } from "@/lib/content/receptionist-demo";
import { cn } from "@/lib/utils";

type CallStatusProps = {
  status: VoiceCallStatus;
  label: string;
};

const isLive = (status: VoiceCallStatus) =>
  status === "listening" || status === "speaking" || status === "thinking";

/** The dot and words that say whose turn it is; read out as they change. */
export const CallStatus = ({ status, label }: CallStatusProps) => (
  <p
    role="status"
    className="flex items-center gap-2 text-sm text-muted-foreground"
  >
    <span
      aria-hidden="true"
      className={cn(
        "size-2.5 rounded-full",
        isLive(status) ? "bg-primary motion-safe:animate-pulse" : "bg-input",
      )}
    />
    {label}
  </p>
);
