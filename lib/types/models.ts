import type { z } from "zod";
import type {
  agreementDocumentSchema,
  agreementPricesSchema,
  agreementSchema,
  signAgreementSchema,
} from "@/lib/validation/agreement";
import type {
  demoAccessRequestSchema,
  demoGrantSchema,
} from "@/lib/validation/demo-access";
import type { demoPhoneCallSchema } from "@/lib/validation/demo-phone";
import type {
  manualPaymentInputSchema,
  paymentSchema,
} from "@/lib/validation/payment";
import type { paymentRequestSchema } from "@/lib/validation/payment-request";
import type {
  adminProjectInputSchema,
  contactRequestSchema,
  projectRequestSchema,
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
import type { subscriptionRequestSchema } from "@/lib/validation/subscription-request";
import type { userSchema } from "@/lib/validation/user";
import type {
  adminWorkItemInputSchema,
  workItemEditSchema,
  workItemFiltersSchema,
  workItemImportRowSchema,
  workItemInputSchema,
  workItemSchema,
  workItemUpdateSchema,
} from "@/lib/validation/work-item";

export type WithId<Data> = Data & { id: string };

export type UserData = z.infer<typeof userSchema>;
export type User = WithId<UserData>;
export type UserRole = UserData["role"];

export type ProjectRequestData = z.infer<typeof projectRequestSchema>;
export type ProjectRequest = WithId<ProjectRequestData>;
export type ProjectRequestStatus = ProjectRequestData["status"];
export type ProjectDeliveryStatus = NonNullable<
  ProjectRequestData["deliveryStatus"]
>;
export type Agreement = z.infer<typeof agreementSchema>;
export type AgreementLine = Agreement["oneTimeLines"][number];
export type AgreementDocument = z.infer<typeof agreementDocumentSchema>;
export type AgreementSignature = NonNullable<Agreement["signature"]>;
export type SignAgreementInput = z.output<typeof signAgreementSchema>;
export type AgreementPrices = z.output<typeof agreementPricesSchema>;
// What the admin's form holds before parsing: the amounts are typed text.
export type AgreementPricesInput = z.input<typeof agreementPricesSchema>;
export type AdminProjectInput = z.output<typeof adminProjectInputSchema>;
export type AdminProjectFormInput = z.input<typeof adminProjectInputSchema>;
export type ContactRequest = z.output<typeof contactRequestSchema>;
// What the contact form holds before parsing.
export type ContactRequestFormInput = z.input<typeof contactRequestSchema>;
export type ReferralSource = NonNullable<ProjectRequestData["referralSource"]>;
export type ServiceId = ProjectRequestData["services"][number];
export type BudgetId = NonNullable<ProjectRequestData["budget"]>;
export type TimelineId = NonNullable<ProjectRequestData["timeline"]>;

export type PaymentData = z.infer<typeof paymentSchema>;
export type Payment = WithId<PaymentData>;
export type PaymentStatus = PaymentData["status"];
export type PaymentSource = PaymentData["source"];
export type ManualPaymentInput = z.output<typeof manualPaymentInputSchema>;
// What the admin's payment form holds before parsing: the amount is typed text.
export type ManualPaymentFormInput = z.input<typeof manualPaymentInputSchema>;

export type PaymentRequestData = z.infer<typeof paymentRequestSchema>;
export type PaymentRequest = WithId<PaymentRequestData>;
export type PaymentRequestItem = PaymentRequestData["items"][number];
export type PaymentRequestStatus = PaymentRequestData["status"];
// What a repository stores, before the schema fills in defaults like source.
export type NewPaymentRequest = z.input<typeof paymentRequestSchema>;

export type SubscriptionRequestData = z.infer<typeof subscriptionRequestSchema>;
export type SubscriptionRequest = WithId<SubscriptionRequestData>;
export type SubscriptionRequestStatus = SubscriptionRequestData["status"];
export type NewSubscriptionRequest = z.input<typeof subscriptionRequestSchema>;

export type SubscriptionData = z.infer<typeof subscriptionSchema>;
export type Subscription = WithId<SubscriptionData>;
export type SubscriptionPlan = SubscriptionData["plan"];
export type CatalogPlanId = Exclude<SubscriptionPlan, "custom">;
export type OfferedPlanId = NonNullable<SubscriptionRequestData["plan"]>;
export type AdsAfterEnd = NonNullable<SubscriptionData["adsAfterEnd"]>;
export type SubscriptionStatus = SubscriptionData["status"];

export type WorkItemData = z.infer<typeof workItemSchema>;
export type WorkItem = WithId<WorkItemData>;
export type WorkItemPriority = WorkItemData["priority"];
export type WorkItemKind = WorkItemData["kind"];
export type WorkItemStatus = WorkItemData["status"];
export type WorkItemSource = WorkItemData["source"];
export type WorkItemInput = z.output<typeof workItemInputSchema>;
// What the portal form holds before parsing: the done-when check may be blank.
export type WorkItemFormInput = z.input<typeof workItemInputSchema>;
export type AdminWorkItemInput = z.output<typeof adminWorkItemInputSchema>;
export type WorkItemUpdate = z.output<typeof workItemUpdateSchema>;
// What the admin's edit form holds before parsing: the order is typed text.
export type WorkItemEditFormInput = z.input<typeof workItemEditSchema>;
export type WorkItemFilters = z.output<typeof workItemFiltersSchema>;
export type WorkItemStatusFilter = WorkItemFilters["status"];
export type WorkItemImportRow = z.output<typeof workItemImportRowSchema>;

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

export type DemoAccessRequestData = z.infer<typeof demoAccessRequestSchema>;
export type DemoAccessRequest = WithId<DemoAccessRequestData>;
export type DemoAccessRequestStatus = DemoAccessRequestData["status"];
export type DemoChannel = DemoAccessRequestData["channels"][number];
export type DemoGrantData = z.infer<typeof demoGrantSchema>;
export type DemoGrant = WithId<DemoGrantData>;

// What an admin sees after granting a demo: whose account it was unlocked on,
// or the private link, shown only this once.
export type DemoGrantOutcome =
  | { kind: "account"; email: string }
  | { kind: "link"; url: string; mailtoHref: string };

export type DemoPhoneCallData = z.infer<typeof demoPhoneCallSchema>;
// Keyed by the Twilio call SID.
export type DemoPhoneCall = WithId<DemoPhoneCallData>;

// A finalized Stripe invoice, read live from Stripe for the billing page.
export type InvoiceStatus = "open" | "paid" | "uncollectible" | "void";

export type Invoice = {
  id: string;
  number: string | null;
  status: InvoiceStatus;
  // Smallest currency unit (cents), tax included.
  total: number;
  currency: string;
  createdAt: Date;
  pdfUrl: string | null;
  // Stripe's hosted page, offered only while the invoice is still unpaid.
  payUrl: string | null;
};

// The billing page lists recent invoices plus every unpaid one; older paid
// invoices stay in the Customer Portal.
export type InvoiceHistory = {
  invoices: Invoice[];
  hasOlderInvoices: boolean;
};

// One row of the portal's payments list: a request from the studio, or a
// payment made outside one (a deposit link, a plan charge).
export type PaymentEntry =
  | { kind: "request"; request: PaymentRequest }
  | { kind: "payment"; payment: Payment };
