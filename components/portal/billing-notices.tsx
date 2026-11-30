import {
  BeakerIcon,
  CheckCircleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";
import type { CheckoutOutcome } from "@/lib/routes";

type NoticeProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  role: "note" | "status";
  message: string;
};

const Notice = ({ icon: Icon, role, message }: NoticeProps) => (
  <p
    role={role}
    className="flex items-start gap-3 rounded-2xl border border-input bg-card px-4 py-3 text-[15px]"
  >
    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
    {message}
  </p>
);

export const TestModeBanner = () => (
  <Notice
    icon={BeakerIcon}
    role="note"
    message="Test mode: payments use Stripe's sandbox and no real cards are charged."
  />
);

// A notice only: the payment itself shows up once Stripe's webhook lands.
const checkoutMessages: Record<CheckoutOutcome, NoticeProps> = {
  success: {
    icon: CheckCircleIcon,
    role: "status",
    message: "Thanks! Your payment is processing and will show here shortly.",
  },
  canceled: {
    icon: InformationCircleIcon,
    role: "status",
    message: "Checkout canceled. You weren't charged.",
  },
};

export const CheckoutNotice = ({ outcome }: { outcome: CheckoutOutcome }) => (
  <Notice {...checkoutMessages[outcome]} />
);

// Shown when the receipt link comes back without one: Stripe can take a
// moment to finish a charge, or couldn't be reached.
export const ReceiptUnavailableNotice = () => (
  <Notice
    icon={InformationCircleIcon}
    role="status"
    message="This receipt isn't available yet. Please try again in a moment."
  />
);
