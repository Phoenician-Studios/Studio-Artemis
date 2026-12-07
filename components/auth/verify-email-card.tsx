import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthPageLink } from "@/components/auth/auth-page-link";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";
import { Button } from "@/components/ui/button";
import { requireUnverifiedUser } from "@/lib/auth/current-user";
import { resolveRedirectPath } from "@/lib/auth/redirect-path";
import { routes } from "@/lib/routes";

type VerifyEmailCardProps = {
  /** Where the client was headed; unchecked until resolved here. */
  next: string | undefined;
};

export const VerifyEmailCard = async ({ next }: VerifyEmailCardProps) => {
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
      <Button asChild>
        <Link href={resolveRedirectPath(next)}>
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
