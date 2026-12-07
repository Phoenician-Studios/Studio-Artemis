import { FormAlert } from "@/components/auth/form-alert";
import { FormNotice } from "@/components/auth/form-notice";

type FormMessagesProps = {
  error: string | undefined;
  notice: string | undefined;
};

/** The error and confirmation slots above an auth form that sends email. */
export const FormMessages = ({ error, notice }: FormMessagesProps) => (
  <>
    <div className="not-empty:mb-6">
      {error && <FormAlert>{error}</FormAlert>}
    </div>
    {/* Rendered while empty too: a live region has to exist before its
        message arrives for screen readers to announce it. */}
    <div role="status" className="not-empty:mb-6">
      {notice && <FormNotice>{notice}</FormNotice>}
    </div>
  </>
);
