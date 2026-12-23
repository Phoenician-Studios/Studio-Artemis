import Link from "next/link";
import {
  PendingRequestBanner,
  PendingRequestStack,
} from "@/components/portal/pending-request-banner";
import { Button } from "@/components/ui/button";
import { projectTitle } from "@/lib/content/project-request-options";
import { portalRequestHref } from "@/lib/routes";
import type { ProjectRequest } from "@/lib/types/models";

type AgreementsToSignProps = { requests: readonly ProjectRequest[] };

export const AgreementsToSign = ({ requests }: AgreementsToSignProps) => (
  <PendingRequestStack>
    {requests.map((request) => (
      <PendingRequestBanner
        key={request.id}
        message={`Your agreement for ${projectTitle(request)} is ready to sign.`}
        sentAt={request.createdAt}
        actions={
          <Button asChild>
            <Link href={portalRequestHref(request.id)}>Review and sign</Link>
          </Button>
        }
      />
    ))}
  </PendingRequestStack>
);
