import type { z } from "zod";
import type { paymentSchema } from "@/lib/validation/payment";
import type {
  projectRequestInputSchema,
  projectRequestSchema,
  projectRequestSubmissionSchema,
} from "@/lib/validation/project-request";
import type {
  callLeadSchema,
  endedCallSchema,
  receptionistCallSchema,
  startedCallSchema,
  transcriptEntrySchema,
  turnEventSchema,
} from "@/lib/validation/receptionist";
import type { stripeEventSchema } from "@/lib/validation/stripe-event";
import type { subscriptionSchema } from "@/lib/validation/subscription";
import type { userSchema } from "@/lib/validation/user";

export type WithId<Data> = Data & { id: string };

export type UserData = z.infer<typeof userSchema>;
export type User = WithId<UserData>;
export type UserRole = UserData["role"];

export type ProjectRequestData = z.infer<typeof projectRequestSchema>;
export type ProjectRequest = WithId<ProjectRequestData>;
export type ProjectRequestStatus = ProjectRequestData["status"];
export type ProjectRequestInput = z.output<typeof projectRequestInputSchema>;
export type ProjectRequestSubmission = z.output<
  typeof projectRequestSubmissionSchema
>;
export type ServiceId = ProjectRequestData["services"][number];
export type BudgetId = ProjectRequestData["budget"];
export type TimelineId = ProjectRequestData["timeline"];

export type PaymentData = z.infer<typeof paymentSchema>;
export type Payment = WithId<PaymentData>;
export type PaymentStatus = PaymentData["status"];

export type SubscriptionData = z.infer<typeof subscriptionSchema>;
export type Subscription = WithId<SubscriptionData>;
export type SubscriptionPlan = SubscriptionData["plan"];
export type SubscriptionStatus = SubscriptionData["status"];

export type ProcessedStripeEvent = WithId<z.infer<typeof stripeEventSchema>>;

export type ReceptionistCallData = z.infer<typeof receptionistCallSchema>;
export type ReceptionistCall = WithId<ReceptionistCallData>;
export type ReceptionistChannel = ReceptionistCallData["channel"];
export type ReceptionistCallStatus = ReceptionistCallData["status"];
export type TranscriptEntry = z.infer<typeof transcriptEntrySchema>;
export type TranscriptRole = TranscriptEntry["role"];
export type CallLead = z.infer<typeof callLeadSchema>;
export type TurnEvent = z.infer<typeof turnEventSchema>;
export type StartedCall = z.infer<typeof startedCallSchema>;
export type EndedCall = z.infer<typeof endedCallSchema>;
