import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Sign in" };

const SignInPage = () => (
  <Container className="flex justify-center py-12 sm:py-20">
    <AuthCard
      title="Welcome back"
      description="Sign in to see your project requests, payments and plan."
      footer={
        <>
          New here?{" "}
          <Link href={routes.signUp} className="text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthCard>
  </Container>
);

export default SignInPage;
