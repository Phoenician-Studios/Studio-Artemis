type FieldErrorProps = {
  id: string;
  message?: string;
};

export const FieldError = ({ id, message }: FieldErrorProps) =>
  message ? (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
