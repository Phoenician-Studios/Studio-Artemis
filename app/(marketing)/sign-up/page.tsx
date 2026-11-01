import { AuthCard } from "@/components/auth/auth-card";
import { AuthPageLink } from "@/components/auth/auth-page-link";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

const description = "Track your project, pay invoices and manage your plan.";

export const metadata = publicPageMetadata({
  title: "Create an account",
  description,
  path: routes.signUp,
});

const SignUpPage = () => (
  <Container className="flex justify-center py-12 sm:py-20">
    <AuthCard
      title="Create your account"
      description={description}
      footer={
        <>
          Already have an account?{" "}
          <AuthPageLink href={routes.signIn}>Sign in</AuthPageLink>
        </>
      }
    >
      <SignUpForm />
    </AuthCard>
  </Container>
);

export default SignUpPage;
