import { z } from "zod";
import { subscriptionPlans } from "@/lib/validation/subscription";

export const planCheckoutSchema = z.enum(subscriptionPlans);
