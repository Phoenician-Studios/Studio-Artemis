import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthPageLink } from "@/components/auth/auth-page-link";
import { FormAlert } from "@/components/auth/form-alert";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";
import { Button } from "@/components/ui/button";
import { requireUnverifiedUser } from "@/lib/auth/current-user";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";
import { routes, verifyEmailCheckHref } from "@/lib/routes";

type VerifyEmailCardProps = {
  /** Where the client was headed; unchecked until resolved here. */
  next: string | undefined;
  /** Arrived from "continue", so the address was checked and is unverified. */
  wasChecked: boolean;
};

export const VerifyEmailCard = async ({
  next,
  wasChecked,
}: VerifyEmailCardProps) => {
  const { email } = await requireUnverifiedUser(next);

  return (
    <AuthCard
      title="Check your email"
      description={`We sent a link to ${email}. Open it to verify your address, then come back here.`}
      footer={
        <>
          Used the wrong address?{" "}
          <AuthPageLink href={routes.signUp}>Create a new account</AuthPageLink>
        </>
      }
    >
      {wasChecked && (
        <FormAlert>
          Your address isn&apos;t verified yet. Open the link in the email, then
          continue.
        </FormAlert>
      )}
      <Button asChild>
        <Link href={verifyEmailCheckHref(resolveRedirectPath(next))}>
          I&apos;ve verified it, continue
        </Link>
      </Button>
      <p className="text-sm text-muted-foreground">
        No email? Check your spam folder, or get a new link.
      </p>
      <ResendVerificationForm email={email} />
    </AuthCard>
  );
};
