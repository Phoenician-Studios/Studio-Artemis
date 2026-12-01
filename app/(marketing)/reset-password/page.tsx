import { AuthCard } from "@/components/auth/auth-card";
import { AuthPageLink } from "@/components/auth/auth-page-link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Container } from "@/components/layout/container";
import { routes } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";

export const metadata = privatePageMetadata("Reset password");

const ResetPasswordPage = () => (
  <Container className="flex justify-center py-6 sm:py-20">
    <AuthCard
      title="Reset your password"
      description="Enter the email you sign in with and we'll send you a link to choose a new password."
      footer={
        <>
          Remembered it?{" "}
          <AuthPageLink href={routes.signIn}>Back to sign in</AuthPageLink>
        </>
      }
    >
      <ResetPasswordForm />
    </AuthCard>
  </Container>
);

export default ResetPasswordPage;
