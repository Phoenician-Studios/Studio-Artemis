import { Suspense } from "react";
import { VerifyEmailCard } from "@/components/auth/verify-email-card";
import { Container } from "@/components/layout/container";
import { privatePageMetadata } from "@/lib/seo/page-metadata";

export const metadata = privatePageMetadata("Verify your email");

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const VerifyEmailContent = async ({
  searchParams,
}: Pick<PageProps<"/verify-email">, "searchParams">) => (
  <VerifyEmailCard next={firstValue((await searchParams).next)} />
);

// The card reads the session, so it renders per request inside Suspense.
const VerifyEmailPage = ({ searchParams }: PageProps<"/verify-email">) => (
  <Container className="flex justify-center py-6 sm:py-20">
    <Suspense>
      <VerifyEmailContent searchParams={searchParams} />
    </Suspense>
  </Container>
);

export default VerifyEmailPage;
