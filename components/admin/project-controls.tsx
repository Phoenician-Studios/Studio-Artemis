import { AdminActionButton } from "@/components/admin/admin-action-button";
import type { SaveProject } from "@/components/admin/admin-project-form";
import { EditProjectDialog } from "@/components/admin/edit-project-dialog";
import { projectDeletionBlockedReason } from "@/lib/content/deletion-blocked";
import type { ActionResult } from "@/lib/types/action-result";
import type { ProjectRequest } from "@/lib/types/models";

type ProjectControlsProps = {
  project: ProjectRequest;
  // False while billing points at the project; Delete then says why.
  isDeletable: boolean;
  // Server actions bound to the project.
  onSave: SaveProject;
  onDelete: () => Promise<ActionResult>;
};

/** Edit and delete for a project on its admin page. */
// Contact form messages have no company.
const describeOwner = ({
  name,
  company,
}: Pick<ProjectRequest, "name" | "company">) =>
  company ? `${name}'s project for ${company}` : `${name}'s project`;

export const ProjectControls = ({
  project,
  isDeletable,
  onSave,
  onDelete,
}: ProjectControlsProps) => (
  <div className="flex flex-wrap items-start gap-3">
    <EditProjectDialog project={project} onSave={onSave} />
    <AdminActionButton
      label="Delete project"
      pendingLabel="Deleting…"
      confirm={{
        title: "Delete this project?",
        description: `${describeOwner(project)} comes off the admin lists and the client's Projects tab. This can't be undone.`,
        confirmLabel: "Delete project",
      }}
      disabledReason={isDeletable ? undefined : projectDeletionBlockedReason}
      onAction={onDelete}
    />
  </div>
);
