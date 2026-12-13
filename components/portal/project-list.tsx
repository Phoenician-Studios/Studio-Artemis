import Link from "next/link";
import { RequestList } from "@/components/portal/request-list";
import { Button } from "@/components/ui/button";
import { startProjectLink } from "@/lib/site-config";
import type { ProjectRequest } from "@/lib/types/models";

type ProjectListProps = { requests: readonly ProjectRequest[] };

/** The client's project requests, with the way to start another. */
export const ProjectList = ({ requests }: ProjectListProps) => (
  <div className="flex flex-col gap-6">
    {/* The empty list carries its own Start a project button. */}
    {requests.length > 0 && (
      <Button asChild className="self-start">
        <Link href={startProjectLink.href}>{startProjectLink.label}</Link>
      </Button>
    )}
    <RequestList requests={requests} />
  </div>
);
