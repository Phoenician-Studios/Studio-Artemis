import { AuthCard } from "@/components/auth/auth-card";
import { AuthPageLink } from "@/components/auth/auth-page-link";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

const description = "Sign in to see your project requests, payments and plan.";

export const metadata = publicPageMetadata({
  title: "Sign in",
  description,
  path: routes.signIn,
});

const SignInPage = () => (
  <Container className="flex justify-center py-12 sm:py-20">
    <AuthCard
      title="Welcome back"
      description={description}
      footer={
        <>
          New here?{" "}
          <AuthPageLink href={routes.signUp}>Create an account</AuthPageLink>
        </>
      }
    >
      <SignInForm />
    </AuthCard>
  </Container>
);

export default SignInPage;
