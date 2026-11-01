import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Create an account" };

const SignUpPage = () => (
  <Container className="flex justify-center py-12 sm:py-20">
    <AuthCard
      title="Create your account"
      description="Track your project, pay invoices and manage your plan."
      footer={
        <>
          Already have an account?{" "}
          <Link href={routes.signIn} className="text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthCard>
  </Container>
);

export default SignUpPage;
