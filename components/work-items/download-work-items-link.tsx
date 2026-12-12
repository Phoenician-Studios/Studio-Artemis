import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";

type DownloadWorkItemsLinkProps = {
  // A route that answers with the sheet as an attachment.
  href: string;
};

/** Saves the list as a CSV sheet in the same columns the import reads. */
export const DownloadWorkItemsLink = ({ href }: DownloadWorkItemsLinkProps) => (
  <Button asChild variant="outline">
    <a href={href} download>
      <ArrowDownTrayIcon aria-hidden />
      Download CSV
    </a>
  </Button>
);
