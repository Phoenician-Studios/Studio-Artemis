import { Suspense } from "react";
import { VerifyEmailCard } from "@/components/auth/verify-email-card";
import { Container } from "@/components/layout/container";
import { verifyEmailCheckParam } from "@/lib/routes";
import { privatePageMetadata } from "@/lib/seo/page-metadata";

export const metadata = privatePageMetadata("Verify your email");

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const VerifyEmailContent = async ({
  searchParams,
}: Pick<PageProps<"/verify-email">, "searchParams">) => {
  const query = await searchParams;
  return (
    <VerifyEmailCard
      next={firstValue(query.next)}
      wasChecked={query[verifyEmailCheckParam] !== undefined}
    />
  );
};

// The card reads the session, so it renders per request inside Suspense.
const VerifyEmailPage = ({ searchParams }: PageProps<"/verify-email">) => (
  <Container className="flex justify-center py-6 sm:py-20">
    <Suspense>
      <VerifyEmailContent searchParams={searchParams} />
    </Suspense>
  </Container>
);

export default VerifyEmailPage;
