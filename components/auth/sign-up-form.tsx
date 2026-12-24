"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { AuthOptions } from "@/components/auth/auth-options";
import { HoneypotField } from "@/components/shared/honeypot-field";
import { PendingLabel } from "@/components/shared/pending-label";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  signInWithGoogle,
  signUpWithPassword,
} from "@/lib/auth/browser-session";
import { takeSignUpPrefill } from "@/lib/auth/sign-up-prefill";
import { verifyEmailHref } from "@/lib/routes";
import {
  newPasswordMinLength,
  signUpSchema,
  type SignUpInput,
} from "@/lib/validation/auth";

const passwordHint = `At least ${newPasswordMinLength} characters`;

export const SignUpForm = () => {
  const { run, formError, pendingMethod } = useAuthAction();
  const [honeypot, setHoneypot] = useState("");
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  // After hydration: the page is prerendered, and storage is the browser's.
  const { reset } = form;
  useEffect(() => {
    const prefill = takeSignUpPrefill();
    if (prefill) reset({ ...prefill, password: "" });
  }, [reset]);

  // A filled honeypot is a bot: create nothing and tell it nothing.
  const submit = form.handleSubmit((values) => {
    if (honeypot !== "") return;
    // New addresses must be verified first, so go straight there: via the
    // portal, a client-side redirect can land after the client has moved on.
    run("email", () => signUpWithPassword(values), verifyEmailHref);
  });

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
          <HoneypotField value={honeypot} onChange={setHoneypot} />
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
