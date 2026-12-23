import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  scheduledEndText,
  studioTaskOnEnd,
} from "@/lib/content/plan-cancellation";
import { subscriptionNameOf } from "@/lib/content/plan-offers";
import { adminClientHref } from "@/lib/routes";
import type { EndingService } from "@/lib/services/admin-client-service";

type EndingServicesCardProps = { services: readonly EndingService[] };

const ClientName = ({ client }: Pick<EndingService, "client">) =>
  client ? (
    <Link
      href={adminClientHref(client.id)}
      className="text-primary underline underline-offset-4 hover:text-primary-hover"
    >
      {client.displayName ?? client.email}
    </Link>
  ) : (
    "Guest"
  );

/** Monthly services that stop soon, with what the studio must do that day. */
export const EndingServicesCard = ({ services }: EndingServicesCardProps) => (
  <Card>
    <CardHeader>
      <CardTitle>Services ending</CardTitle>
      <CardDescription>
        Payments stop by themselves. The rest is yours to do on the day.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <ul className="flex flex-col divide-y divide-border">
        {services.map(({ plan, client }) => (
          <li
            key={plan.id}
            className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-6"
          >
            <div>
              <p className="font-medium">
                {subscriptionNameOf(plan)}, <ClientName client={client} />
              </p>
              <p className="text-sm text-muted-foreground">
                {studioTaskOnEnd(plan)}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              {scheduledEndText(plan)}
            </p>
          </li>
        ))}
      </ul>
    </CardContent>
  </Card>
);
