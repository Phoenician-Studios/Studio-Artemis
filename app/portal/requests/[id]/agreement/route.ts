import { NextResponse } from "next/server";
import { signedAgreementText } from "@/lib/agreements/agreement-text";
import { requireUser } from "@/lib/auth/current-user";
import { portalRequestHref } from "@/lib/routes";
import { getAgreementService } from "@/lib/services/agreement-service";
import { requestIdSchema } from "@/lib/validation/admin";

const notFoundResponse = () => new NextResponse(null, { status: 404 });

// The signed copy as a file, for the client and for admins.
export const GET = async (
  _request: Request,
  { params }: RouteContext<"/portal/requests/[id]/agreement">,
) => {
  const id = requestIdSchema.safeParse((await params).id);
  if (!id.success) return notFoundResponse();

  const user = await requireUser(portalRequestHref(id.data));
  const signature = await getAgreementService().findSignature(id.data, user);
  if (!signature) return notFoundResponse();

  return new NextResponse(signedAgreementText(signature), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="studio-artemis-agreement.txt"',
      "Cache-Control": "private, no-store",
    },
  });
};
