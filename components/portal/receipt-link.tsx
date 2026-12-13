import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { portalPaymentReceiptHref } from "@/lib/routes";

// Opens Stripe's receipt, which has the PDF download, in a new tab so the
// client keeps their place here.
export const ReceiptLink = ({
  paymentId,
  className,
}: {
  paymentId: string;
  className?: string;
}) => (
  <Button asChild size="sm" variant="outline" className={className}>
    <a
      href={portalPaymentReceiptHref(paymentId)}
      target="_blank"
      rel="noopener noreferrer"
    >
      <ArrowDownTrayIcon aria-hidden />
      Download receipt
    </a>
  </Button>
);
