"use client";

import {
  EnvelopeIcon,
  LinkIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import { useState } from "react";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { DemoGrantForm } from "@/components/admin/demo-grant-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/types/action-result";
import type { DemoGrantOutcome } from "@/lib/types/models";
import type { DemoGrantOptionsInput } from "@/lib/validation/demo-access";

type Requester = { name: string; email: string };

type DemoGrantDialogProps = {
  mode: DemoGrantOutcome["kind"];
  requester: Requester;
  // A server action that saves the grant and refreshes the page.
  onGrant: (
    form: DemoGrantOptionsInput,
  ) => Promise<ActionResult<DemoGrantOutcome>>;
};

const dialogCopy = {
  account: {
    trigger: "Unlock on account",
    icon: UserCircleIcon,
    title: "Unlock on their account",
    description: (requester: Requester) =>
      `Unlocks the demo for the account that uses ${requester.email}. They'll find it under Demos in their portal.`,
    submit: "Unlock demo",
  },
  link: {
    trigger: "Create link",
    icon: LinkIcon,
    title: "Create a private link",
    description: (requester: Requester) =>
      `Anyone with the link can open the demo, no account needed. Send it to ${requester.name} yourself; it's shown only once.`,
    submit: "Generate link",
  },
} as const;

const DoneButton = () => (
  <DialogFooter>
    <DialogClose asChild>
      <Button type="button">Done</Button>
    </DialogClose>
  </DialogFooter>
);

type GrantedProps = { outcome: DemoGrantOutcome; requester: Requester };

const Granted = ({ outcome, requester }: GrantedProps) =>
  outcome.kind === "account" ? (
    <div className="flex flex-col gap-4">
      <p role="status" className="text-[15px]">
        Unlocked on {outcome.email}&apos;s account.
      </p>
      <DoneButton />
    </div>
  ) : (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="demo-link">Demo link</Label>
        <Input
          id="demo-link"
          readOnly
          value={outcome.url}
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <CopyLinkButton url={outcome.url} />
        <Button asChild variant="outline">
          <a href={outcome.mailtoHref}>
            <EnvelopeIcon aria-hidden />
            Email it to {requester.name}
          </a>
        </Button>
      </div>
      <DoneButton />
    </div>
  );

export const DemoGrantDialog = ({
  mode,
  requester,
  onGrant,
}: DemoGrantDialogProps) => {
  const [outcome, setOutcome] = useState<DemoGrantOutcome>();
  const copy = dialogCopy[mode];
  const TriggerIcon = copy.icon;

  // Closing starts over, so a link is never shown a second time.
  const handleOpenChange = (open: boolean) => {
    if (!open) setOutcome(undefined);
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant={mode === "account" ? "default" : "outline"}>
          <TriggerIcon aria-hidden />
          {copy.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {copy.title}
          </DialogTitle>
          <DialogDescription>{copy.description(requester)}</DialogDescription>
        </DialogHeader>
        {outcome ? (
          <Granted outcome={outcome} requester={requester} />
        ) : (
          <DemoGrantForm
            submitLabel={copy.submit}
            onGrant={onGrant}
            onGranted={setOutcome}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
