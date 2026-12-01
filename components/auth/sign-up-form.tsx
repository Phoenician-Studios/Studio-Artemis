"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { AuthOptions } from "@/components/auth/auth-options";
import { PendingLabel } from "@/components/shared/pending-label";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  signInWithGoogle,
  signUpWithPassword,
} from "@/lib/auth/browser-session";
import {
  newPasswordMinLength,
  signUpSchema,
  type SignUpInput,
} from "@/lib/validation/auth";

const passwordHint = `At least ${newPasswordMinLength} characters`;

export const SignUpForm = () => {
  const { run, formError, pendingMethod } = useAuthAction();
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const submit = form.handleSubmit((values) =>
    run("email", () => signUpWithPassword(values)),
  );

  return (
    <AuthOptions
      formError={formError}
      pendingMethod={pendingMethod}
      onGoogleSignIn={() => run("google", signInWithGoogle)}
    >
      <form noValidate onSubmit={submit}>
        <FieldGroup>
          <AuthFormField
            control={form.control}
            name="name"
            label="Name"
            autoComplete="name"
          />
          <AuthFormField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <AuthFormField
            control={form.control}
            name="password"
            label="Password"
            description={passwordHint}
            type="password"
            autoComplete="new-password"
          />
          <Button
            type="submit"
            disabled={pendingMethod !== undefined}
            aria-busy={pendingMethod === "email"}
          >
            <PendingLabel
              isPending={pendingMethod === "email"}
              pendingText="Creating account…"
            >
              Create account
            </PendingLabel>
          </Button>
        </FieldGroup>
      </form>
    </AuthOptions>
  );
};
