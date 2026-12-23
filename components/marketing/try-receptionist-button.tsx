import { MicrophoneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { demoRequestHref } from "@/lib/routes";

/** Opens the live browser demo. */
export const TryReceptionistButton = () => (
  <Button asChild size="lg">
    <Link href={demoRequestHref}>
      <MicrophoneIcon aria-hidden="true" />
      Try it in your browser
    </Link>
  </Button>
);
