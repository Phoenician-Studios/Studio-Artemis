import type { ReactNode } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

type AuthCardProps = {
  title: string;
  description: string;
  /** A line under the form, e.g. a link to the other auth page. */
  footer: ReactNode;
  children: ReactNode;
};

export const AuthCard = ({
  title,
  description,
  footer,
  children,
}: AuthCardProps) => (
  <Card className="w-full max-w-md rounded-2xl [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
    <CardHeader className="gap-2">
      <h1 className="font-heading text-3xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      {children}
      <p className="text-center text-sm text-muted-foreground">{footer}</p>
    </CardContent>
  </Card>
);
