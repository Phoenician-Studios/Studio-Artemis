import { z } from "zod";

export const projectRequestStatuses = [
  "new",
  "contacted",
  "quoted",
  "won",
  "lost",
] as const;

export const projectRequestSchema = z.object({
  // Null when a visitor submits the wizard without an account.
  uid: z.string().min(1).nullable(),
  name: z.string().trim().min(1),
  email: z.email(),
  company: z.string().trim(),
  website: z.url().optional(),
  problem: z.string().trim().min(1),
  services: z.array(z.string().min(1)).min(1),
  budget: z.string().min(1),
  timeline: z.string().min(1),
  status: z.enum(projectRequestStatuses),
  createdAt: z.date(),
});
