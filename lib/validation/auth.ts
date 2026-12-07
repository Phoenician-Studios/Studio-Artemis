import { z } from "zod";

const email = z.string().trim().pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

// Firebase's own minimum is 6; 8 is the common baseline for new accounts.
export const newPasswordMinLength = 8;

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name."),
  email,
  password: z
    .string()
    .min(
      newPasswordMinLength,
      `Use at least ${newPasswordMinLength} characters.`,
    ),
});

export const passwordResetSchema = z.object({ email });

// The email comes from the session; the password proves it is still them.
export const verificationResendSchema = signInSchema.pick({ password: true });

export const createSessionSchema = z.object({
  idToken: z.string().min(1),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
export type VerificationResendInput = z.infer<typeof verificationResendSchema>;
