import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PortalPage } from "@/components/portal/portal-page";
import { RequestDetails } from "@/components/portal/request-details";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getClientPortalService } from "@/lib/services/client-portal-service";

export const metadata = privatePageMetadata("Request");

const PortalRequestPage = async ({
  params,
}: PageProps<"/portal/requests/[id]">) => {
  const { id } = await params;
  const user = await requireUser(portalRequestHref(id));
  // Someone else's request is a 404 too, so ids reveal nothing.
  const request = await getClientPortalService().findRequest(user.uid, id);
  if (!request) notFound();

  return (
    <PortalPage
      title="Project request"
      description={`${request.company}, sent by ${request.name}.`}
    >
      <Link
        href={routes.portalRequests}
        className="inline-flex w-fit items-center gap-2 text-[15px] text-primary hover:text-primary-hover"
      >
        <ArrowLeftIcon aria-hidden className="size-4" />
        All requests
      </Link>
      <RequestDetails request={request} />
    </PortalPage>
  );
};

export default PortalRequestPage;
