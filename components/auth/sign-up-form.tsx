"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { AuthOptions } from "@/components/auth/auth-options";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  signInWithGoogle,
  signUpWithPassword,
} from "@/lib/auth/browser-session";
import { signUpSchema, type SignUpInput } from "@/lib/validation/auth";

export const SignUpForm = () => {
  const { run, formError, isPending } = useAuthAction();
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const submit = form.handleSubmit((values) =>
    run(() => signUpWithPassword(values)),
  );

  return (
    <AuthOptions
      formError={formError}
      isPending={isPending}
      onGoogleSignIn={() => run(signInWithGoogle)}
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
            type="password"
            autoComplete="new-password"
          />
          <Button type="submit" disabled={isPending}>
            Create account
          </Button>
        </FieldGroup>
      </form>
    </AuthOptions>
  );
};
