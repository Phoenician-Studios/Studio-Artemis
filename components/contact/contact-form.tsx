"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  useState,
  useTransition,
  type ComponentProps,
  type FormEvent,
} from "react";
import { Controller, useForm } from "react-hook-form";
import { ContactSent } from "@/components/contact/contact-sent";
import { PickedPrice } from "@/components/contact/picked-price";
import { FormSelectField } from "@/components/shared/form-select-field";
import { FormTextField } from "@/components/shared/form-text-field";
import { HoneypotField } from "@/components/shared/honeypot-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { readCampaign } from "@/lib/attribution/campaign";
import { referralSourceOptions } from "@/lib/content/lead-sources";
import { submissionFailedMessage } from "@/lib/content/project-request-messages";
import type { PriceSelection } from "@/lib/pricing/price-selection";
import type { ActionResult } from "@/lib/types/action-result";
import type {
  ContactRequest,
  ContactRequestFormInput,
} from "@/lib/types/models";
import { contactRequestSchema } from "@/lib/validation/project-request";

type SendContactResult = ActionResult<{
  isSignedIn: boolean;
  // Whether an agreement for the price they sent can be signed in the portal.
  canSign: boolean;
}>;

type SentMessage = Omit<ComponentProps<typeof ContactSent>, "bookingUrl">;

// A server action. It parses the raw values with the same schema.
export type SendContactRequest = (
  values: ContactRequestFormInput,
) => Promise<SendContactResult>;

type ContactFormProps = {
  onSubmit: SendContactRequest;
  bookingUrl?: string;
  /** The calculator's picks, sent along with the message. */
  priceSelection?: PriceSelection;
};

const emptyValues: ContactRequestFormInput = {
  name: "",
  email: "",
  phone: "",
  message: "",
  honeypot: "",
  referralSource: "",
};

// A dropped connection must not throw away what the visitor typed.
const sendSafely = async (
  send: SendContactRequest,
  values: ContactRequestFormInput,
): Promise<SendContactResult> => {
  try {
    return await send(values);
  } catch {
    return { status: "error", message: submissionFailedMessage };
  }
};

export const ContactForm = ({
  onSubmit,
  bookingUrl,
  priceSelection,
}: ContactFormProps) => {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();
  const [sent, setSent] = useState<SentMessage>();
  const form = useForm<ContactRequestFormInput, unknown, ContactRequest>({
    resolver: zodResolver(contactRequestSchema),
    defaultValues: emptyValues,
  });

  if (sent) return <ContactSent bookingUrl={bookingUrl} {...sent} />;

  const send = () => {
    setFormError(undefined);
    startTransition(async () => {
      const values = form.getValues();
      const result = await sendSafely(onSubmit, {
        ...values,
        campaign: readCampaign(),
        priceSelection,
      });
      if (result.status === "error") {
        setFormError(result.message);
        return;
      }
      trackEvent("generate_lead");
      setSent({
        sender: { name: values.name.trim(), email: values.email.trim() },
        isSignedIn: result.isSignedIn,
        canSign: result.canSign,
      });
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(send)(event);

  return (
    <form noValidate onSubmit={submit} className="relative">
      <FieldGroup>
        {priceSelection && <PickedPrice selection={priceSelection} />}
        <FormTextField
          control={form.control}
          name="name"
          label="Name"
          autoComplete="name"
        />
        <FormTextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
        />
        <FormTextField
          control={form.control}
          name="phone"
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
        />
        <FormTextField
          control={form.control}
          name="message"
          label="How can we help?"
          multiline
        />
        <FormSelectField
          control={form.control}
          name="referralSource"
          label="How did you hear about us? (optional)"
          options={referralSourceOptions}
          placeholder="Pick one"
        />
        <Controller
          control={form.control}
          name="honeypot"
          render={({ field }) => (
            <HoneypotField
              value={field.value ?? ""}
              onChange={field.onChange}
            />
          )}
        />
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" disabled={isPending}>
          <PendingLabel isPending={isPending} pendingText="Sending…">
            Send message
          </PendingLabel>
        </Button>
      </FieldGroup>
    </form>
  );
};
