import type { z } from "zod";
import type { paymentSchema } from "@/lib/validation/payment";
import type { projectRequestSchema } from "@/lib/validation/project-request";
import type { subscriptionSchema } from "@/lib/validation/subscription";
import type { userSchema } from "@/lib/validation/user";

export type WithId<Data> = Data & { id: string };

export type UserData = z.infer<typeof userSchema>;
export type User = WithId<UserData>;
export type UserRole = UserData["role"];

export type ProjectRequestData = z.infer<typeof projectRequestSchema>;
export type ProjectRequest = WithId<ProjectRequestData>;
export type ProjectRequestStatus = ProjectRequestData["status"];

export type PaymentData = z.infer<typeof paymentSchema>;
export type Payment = WithId<PaymentData>;
export type PaymentStatus = PaymentData["status"];

export type SubscriptionData = z.infer<typeof subscriptionSchema>;
export type Subscription = WithId<SubscriptionData>;
export type SubscriptionPlan = SubscriptionData["plan"];
export type SubscriptionStatus = SubscriptionData["status"];
