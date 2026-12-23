import { useId, type ReactNode } from "react";
import { FieldError } from "@/components/shared/field-error";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FieldControlProps = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

type FormFieldProps = {
  label: string;
  error?: string;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
};

export const FormField = ({
  label,
  error,
  className,
  children,
}: FormFieldProps) => {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label
        htmlFor={id}
        className="text-sm leading-normal font-normal text-muted-foreground"
      >
        {label}
      </Label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      <FieldError id={errorId} message={error} />
    </div>
  );
};
