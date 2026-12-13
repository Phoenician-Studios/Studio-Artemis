"use client";

import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { CreatedLink } from "@/components/admin/created-link";
import {
  PlanRequestForm,
  type CreatedPlanRequest,
  type CreatePlanRequest,
} from "@/components/admin/plan-request-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type PlanRequestDialogProps = {
  clientName: string;
  // A server action that stores the plan and returns the billing page URL.
  onCreate: CreatePlanRequest;
};

/** Sets up a monthly plan in a client's portal, or records one. */
export const PlanRequestDialog = ({
  clientName,
  onCreate,
}: PlanRequestDialogProps) => {
  const [created, setCreated] = useState<CreatedPlanRequest>();

  // Closing starts over, so the next plan never shows an old link.
  const handleOpenChange = (open: boolean) => {
    if (!open) setCreated(undefined);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ArrowPathIcon aria-hidden />
          Set up monthly plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Set up a monthly plan
          </DialogTitle>
          <DialogDescription>
            {clientName} sees the plan in their portal with a Start subscription
            button. It stays there until they start it or you withdraw it. A
            plan already running outside Stripe can be recorded instead.
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <CreatedLink label="Billing page" url={created.url}>
            <p role="status">
              {created.isRecorded
                ? `Recorded. ${clientName} sees the plan as recorded by the studio, with no Checkout to start. Record its monthly payments on the project as they come in.`
                : `Sent. ${clientName} can start the plan from their portal now. Share the link if you'd like to tell them yourself; they sign in to start it.`}
            </p>
          </CreatedLink>
        ) : (
          <PlanRequestForm onCreate={onCreate} onCreated={setCreated} />
        )}
      </DialogContent>
    </Dialog>
  );
};
