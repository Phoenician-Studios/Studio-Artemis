import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminSection } from "@/components/admin/admin-section";
import { CallGrantDetails } from "@/components/admin/call-grant-details";
import { CallStatusBadge } from "@/components/admin/status-badges";
import { CallLeadDetails } from "@/components/receptionist/call-lead-details";
import { LiveTranscript } from "@/components/receptionist/live-transcript";
import { requireAdmin } from "@/lib/auth/current-user";
import {
  anonymousCallerName,
  channelLabel,
} from "@/lib/content/receptionist-demo";
import { formatDateTime } from "@/lib/format/date";
import { adminCallHref, routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";
import { getAdminCallService } from "@/lib/services/admin-call-service";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import type { ReceptionistCall } from "@/lib/types/models";
import { callIdSchema } from "@/lib/validation/receptionist";

export const metadata = privatePageMetadata("Receptionist call");

const findCall = async (id: string): Promise<ReceptionistCall> => {
  const callId = callIdSchema.safeParse(id);
  if (!callId.success) notFound();

  try {
    return await getAdminCallService().getCall(callId.data);
  } catch (error) {
    if (error instanceof CallNotFoundError) notFound();
    throw error;
  }
};

const missingSummary = (call: ReceptionistCall) =>
  call.status === "active"
    ? "The call is still open, or the caller left without hanging up."
    : "No summary was written for this call.";

const AdminCallPage = async ({ params }: PageProps<"/admin/calls/[id]">) => {
  const { id } = await params;
  await requireAdmin(adminCallHref(id));
  const call = await findCall(id);
  const grant = await getAdminCallService().getCallGrant(call);

  return (
    <AdminPage
      title={call.lead?.name ?? anonymousCallerName}
      description={`${channelLabel(call.channel)}, ${formatDateTime(call.startedAt)}, ${call.turnCount} turns`}
      backLink={{ href: routes.adminCalls, label: "All calls" }}
      actions={<CallStatusBadge status={call.status} />}
    >
      <AdminSection title="Summary">
        <p className="text-prose-foreground">
          {call.summary ?? missingSummary(call)}
        </p>
      </AdminSection>
      <AdminSection title="Details taken">
        {call.lead ? (
          <CallLeadDetails lead={call.lead} />
        ) : (
          <p className="text-muted-foreground">
            The caller didn&apos;t leave any details.
          </p>
        )}
      </AdminSection>
      {call.grantId && (
        <AdminSection title="Demo access">
          <CallGrantDetails
            grantId={call.grantId}
            grant={grant}
            now={new Date()}
          />
        </AdminSection>
      )}
      <AdminSection title="Transcript">
        <LiveTranscript entries={call.transcript} />
      </AdminSection>
    </AdminPage>
  );
};

export default AdminCallPage;
