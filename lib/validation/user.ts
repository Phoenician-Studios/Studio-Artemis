import { z } from "zod";

export const userRoles = ["client", "admin"] as const;

export const stripeCustomerIdSchema = z.string().min(1);

// `role` mirrors the `admin` custom claim, which stays the source of truth.
export const userSchema = z.object({
  email: z.email(),
  displayName: z.string().min(1).nullable(),
  role: z.enum(userRoles),
  stripeCustomerId: stripeCustomerIdSchema.nullable(),
  createdAt: z.date(),
});
