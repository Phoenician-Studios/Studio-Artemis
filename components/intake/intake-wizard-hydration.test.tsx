import { act, screen } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveIntakeDraft } from "@/components/intake/intake-draft";
import { IntakeWizard } from "@/components/intake/intake-wizard";
import type { ActionResult } from "@/lib/types/action-result";

const succeed = async (): Promise<ActionResult> => ({ status: "success" });

let root: Root | undefined;

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
});

// Server markup has no access to storage, so it is always the first step.
const hydrateWizard = async () => {
  const container = document.createElement("div");
  container.innerHTML = renderToString(<IntakeWizard submit={succeed} />);
  document.body.append(container);
  const onRecoverableError = vi.fn();

  await act(async () => {
    root = hydrateRoot(container, <IntakeWizard submit={succeed} />, {
      onRecoverableError,
    });
  });

  return { onRecoverableError };
};

describe("IntakeWizard hydration", () => {
  it("renders the empty first step on the server even with a draft saved", () => {
    saveIntakeDraft({
      stepIndex: 2,
      values: {
        services: ["website"],
        name: "Grace Hopper",
        email: "",
        company: "",
        website: "",
        problem: "",
      },
    });

    const markup = renderToString(<IntakeWizard submit={succeed} />);

    expect(markup).toContain("What would help your business?");
    expect(markup).not.toContain("Grace Hopper");
  });

  it("restores the draft after hydrating, without a mismatch", async () => {
    saveIntakeDraft({
      stepIndex: 2,
      values: {
        services: ["website"],
        budget: "5k-10k",
        timeline: "asap",
        name: "Grace Hopper",
        email: "",
        company: "",
        website: "",
        problem: "",
      },
    });

    const { onRecoverableError } = await hydrateWizard();

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Grace Hopper");
  });

  it("keeps answers given right after hydrating when there is no draft", async () => {
    await hydrateWizard();

    act(() => screen.getByRole("button", { name: /Mobile app/ }).click());

    expect(screen.getByRole("button", { name: /Mobile app/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
