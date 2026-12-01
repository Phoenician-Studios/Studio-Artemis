import Link from "next/link";
import { useId } from "react";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import { DemoGrantDialog } from "@/components/admin/demo-grant-dialog";
import {
  DemoGrantStateBadge,
  DemoRequestStatusBadge,
} from "@/components/admin/status-badges";
import { Detail } from "@/components/content/detail";
import {
  demoChannelsLabel,
  demoGrantModeLabel,
  demoGrantState,
} from "@/lib/content/demo-access";
import { formatDate } from "@/lib/format/date";
import { adminCallHref } from "@/lib/routes";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  DemoAccessRequest,
  DemoGrant,
  DemoGrantOutcome,
} from "@/lib/types/models";

type GrantAction = (
  requestId: unknown,
  form: unknown,
) => Promise<ActionResult<DemoGrantOutcome>>;

// Server actions, bound to the request or grant here, since a server
// component can't hand a client component a plain closure.
export type DemoAccessActions = {
  unlockOnAccount: GrantAction;
  createLink: GrantAction;
  decline: (requestId: unknown) => Promise<ActionResult>;
  revoke: (grantId: unknown) => Promise<ActionResult>;
};

type DemoAccessRequestCardProps = {
  request: DemoAccessRequest;
  grants: readonly DemoGrant[];
  // When the page was rendered, to tell active grants from expired ones.
  now: Date;
  actions: DemoAccessActions;
};

const linkClassName = "text-primary hover:text-primary-hover";

const RequestSource = ({ callId }: { callId?: string }) =>
  callId ? (
    <Link href={adminCallHref(callId)} className={linkClassName}>
      Receptionist call
    </Link>
  ) : (
    "Request form"
  );

type GrantListProps = {
  grants: readonly DemoGrant[];
  now: Date;
  revoke: DemoAccessActions["revoke"];
};

const GrantList = ({ grants, now, revoke }: GrantListProps) => {
  const headingId = useId();

  return (
    <div className="flex flex-col gap-3">
      <h3 id={headingId} className="text-sm text-subtle-foreground">
        Access granted
      </h3>
      <ul aria-labelledby={headingId} className="flex flex-col gap-3">
        {grants.map((grant) => {
          const state = demoGrantState(grant, now);
          return (
            <li
              key={grant.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
            >
              <div className="flex flex-col gap-1 text-[15px]">
                <span className="font-semibold">
                  {demoGrantModeLabel(grant.mode)} ·{" "}
                  {demoChannelsLabel(grant.channels)}
                </span>
                <span className="text-sm text-muted-foreground">
                  Expires {formatDate(grant.expiresAt)} · {grant.minutesUsed} of{" "}
                  {grant.minutesBudget} minutes used
                  {grant.phoneCode && ` · Phone code ${grant.phoneCode}`}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <DemoGrantStateBadge state={state} />
                {state === "active" && (
                  <AdminActionButton
                    label="Revoke"
                    pendingLabel="Revoking…"
                    size="sm"
                    confirm={{
                      title: "Revoke this demo access?",
                      description:
                        "The demo stops working for them right away. This can't be undone.",
                      confirmLabel: "Revoke access",
                    }}
                    onAction={revoke.bind(null, grant.id)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const DemoAccessRequestCard = ({
  request,
  grants,
  now,
  actions,
}: DemoAccessRequestCardProps) => {
  const headingId = useId();
  const requester = { name: request.name, email: request.email };

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={headingId}
            className="font-heading text-xl font-bold break-words"
          >
            {request.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            Received {formatDate(request.createdAt)}
          </p>
        </div>
        <DemoRequestStatusBadge status={request.status} />
      </div>

      <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Detail term="Email">
          <a href={`mailto:${request.email}`} className={linkClassName}>
            {request.email}
          </a>
        </Detail>
        <Detail term="Company">
          {request.company ?? (
            <span className="text-subtle-foreground">Not given</span>
          )}
        </Detail>
        <Detail term="Demos">{demoChannelsLabel(request.channels)}</Detail>
        <Detail term="Source">
          <RequestSource callId={request.callId} />
        </Detail>
      </dl>

      {request.note && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm text-subtle-foreground">Note</h3>
          <p className="whitespace-pre-line text-prose-foreground">
            {request.note}
          </p>
        </div>
      )}

      {grants.length > 0 && (
        <GrantList grants={grants} now={now} revoke={actions.revoke} />
      )}

      <div className="flex flex-wrap items-start gap-3">
        <DemoGrantDialog
          mode="account"
          requester={requester}
          onGrant={actions.unlockOnAccount.bind(null, request.id)}
        />
        <DemoGrantDialog
          mode="link"
          requester={requester}
          onGrant={actions.createLink.bind(null, request.id)}
        />
        {request.status === "pending" && (
          <AdminActionButton
            label="Decline"
            pendingLabel="Declining…"
            variant="ghost"
            confirm={{
              title: "Decline this request?",
              description:
                "They won't get demo access from this request. This can't be undone.",
              confirmLabel: "Decline request",
            }}
            onAction={actions.decline.bind(null, request.id)}
          />
        )}
      </div>
    </article>
  );
};
