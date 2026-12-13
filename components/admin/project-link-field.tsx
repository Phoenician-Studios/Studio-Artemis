"use client";

import { useFormContext } from "react-hook-form";
import { FormSelectField } from "@/components/shared/form-select-field";
import { projectLinkOptions } from "@/lib/content/request-history";
import type { ProjectRequest } from "@/lib/types/models";

/**
 * Which of the client's projects a request belongs to, if any. Lives inside
 * a FormProvider whose values hold `projectRequestId`.
 */
export const ProjectLinkField = ({
  projects,
  disabled,
}: {
  projects: readonly ProjectRequest[];
  disabled?: boolean;
}) => {
  const { control } = useFormContext<{ projectRequestId: string }>();
  return (
    <FormSelectField
      control={control}
      name="projectRequestId"
      label="Project"
      options={projectLinkOptions(projects)}
      disabled={disabled}
    />
  );
};
