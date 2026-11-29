"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { AuthOptions } from "@/components/auth/auth-options";
import { PendingLabel } from "@/components/auth/pending-label";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  signInWithGoogle,
  signInWithPassword,
} from "@/lib/auth/browser-session";
import { signInSchema, type SignInInput } from "@/lib/validation/auth";

export const SignInForm = () => {
  const { run, formError, pendingMethod } = useAuthAction();
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const submit = form.handleSubmit((values) =>
    run("email", () => signInWithPassword(values)),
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
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <AuthFormField
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
          />
          <Button
            type="submit"
            disabled={pendingMethod !== undefined}
            aria-busy={pendingMethod === "email"}
          >
            <PendingLabel
              isPending={pendingMethod === "email"}
              pendingText="Signing in…"
            >
              Sign in
            </PendingLabel>
          </Button>
        </FieldGroup>
      </form>
    </AuthOptions>
  );
};
