type FieldErrorProps = {
  id: string;
  message?: string;
};

// An alert, so screen readers announce the message as soon as it appears,
// not only when focus reaches the field it describes.
export const FieldError = ({ id, message }: FieldErrorProps) =>
  message ? (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
