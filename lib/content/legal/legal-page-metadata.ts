import type { Metadata } from "next";
import type { LegalDocument } from "@/lib/content/legal/types";

export const legalPageMetadata = ({
  title,
  description,
  path,
}: LegalDocument) =>
  ({
    title,
    description,
    alternates: { canonical: path },
  }) satisfies Metadata;
