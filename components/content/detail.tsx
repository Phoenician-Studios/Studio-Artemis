import type { ReactNode } from "react";

type DetailProps = { term: string; children: ReactNode };

/** One labelled value in a `<dl>` of record details. */
export const Detail = ({ term, children }: DetailProps) => (
  <div className="flex flex-col gap-1">
    <dt className="text-sm text-subtle-foreground">{term}</dt>
    <dd className="break-words">{children}</dd>
  </div>
);
