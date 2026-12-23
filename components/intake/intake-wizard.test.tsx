import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  readIntakeDraft,
  saveIntakeDraft,
} from "@/components/intake/intake-draft";
import { IntakeWizard } from "@/components/intake/intake-wizard";
import type { ActionResult } from "@/lib/types/action-result";

const succeed = async (): Promise<ActionResult> => ({ status: "success" });

const continueButton = () => screen.getByRole("button", { name: "Continue" });

const completeFirstTwoSteps = async () => {
  await userEvent.click(screen.getByRole("button", { name: /Mobile app/ }));
  await userEvent.click(continueButton());
  await userEvent.click(screen.getByRole("radio", { name: "$25k+" }));
  await userEvent.click(screen.getByRole("radio", { name: "Flexible" }));
  await userEvent.click(continueButton());
};

const fillContactDetails = async () => {
  await userEvent.type(screen.getByLabelText("Name"), "Grace Hopper");
  await userEvent.type(screen.getByLabelText("Email"), "grace@example.com");
  await userEvent.type(screen.getByLabelText("Company"), "Navy");
  await userEvent.type(
    screen.getByLabelText("What problem should this solve?"),
    "Crew scheduling.",
  );
};

describe("IntakeWizard", () => {
  it("opens on step one with Back hidden", () => {
    render(<IntakeWizard submit={succeed} />);

    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "What would help your business?",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("explains why it cannot continue", async () => {
    render(<IntakeWizard submit={succeed} />);

    await userEvent.click(continueButton());

    expect(screen.getByText("Pick at least one service.")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  });

  it("moves focus to the first service when none is picked", async () => {
    render(<IntakeWizard submit={succeed} />);

    await userEvent.click(continueButton());

    expect(
      screen.getByRole("button", { name: /^Google Business Profile/ }),
    ).toHaveFocus();
  });

  it("moves focus to the first chip of the first unanswered group", async () => {
    render(<IntakeWizard submit={succeed} />);
    await userEvent.click(screen.getByRole("button", { name: /Mobile app/ }));
    await userEvent.click(continueButton());

    await userEvent.click(continueButton());
    expect(screen.getByRole("radio", { name: "Under $1k" })).toHaveFocus();

    await userEvent.click(screen.getByRole("radio", { name: "$25k+" }));
    await userEvent.click(continueButton());
    expect(screen.getByRole("radio", { name: "ASAP" })).toHaveFocus();
  });

  it("moves focus to the first invalid contact field", async () => {
    render(<IntakeWizard submit={succeed} />);
    await completeFirstTwoSteps();
    await userEvent.type(screen.getByLabelText("Name"), "Grace Hopper");

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(screen.getByLabelText("Email")).toHaveFocus();
  });

  it("walks to the contact step and summarises the picks", async () => {
    render(<IntakeWizard submit={succeed} />);

    await completeFirstTwoSteps();

    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Tell us about you" }),
    ).toHaveFocus();
    expect(
      screen.getByText(/Mobile app · \$25k\+ · Flexible/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send request" }),
    ).toBeInTheDocument();
  });

  it("marks invalid contact fields", async () => {
    render(<IntakeWizard submit={succeed} />);
    await completeFirstTwoSteps();

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Enter a valid email address.",
    );
    expect(screen.getByLabelText("Email")).toBeInvalid();
  });

  it("sends the request and shows the booking link", async () => {
    const submit = vi.fn(succeed);
    render(
      <IntakeWizard submit={submit} bookingUrl="https://cal.com/artemis" />,
    );
    await completeFirstTwoSteps();
    await fillContactDetails();

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("heading", { name: "Request received." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute(
      "href",
      "https://cal.com/artemis",
    );
    expect(screen.queryByText(/Step \d of 3/)).toBeNull();
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ services: ["mobile-app"], honeypot: "" }),
    );
  });

  it("hides Book a call when no booking link is configured", async () => {
    render(<IntakeWizard submit={succeed} />);
    await completeFirstTwoSteps();
    await fillContactDetails();

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    await screen.findByRole("heading", { name: "Request received." });
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to site" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("shows a failed submission as an alert", async () => {
    render(
      <IntakeWizard
        submit={async () => ({ status: "error", message: "Slow down." })}
      />,
    );
    await completeFirstTwoSteps();
    await fillContactDetails();

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Slow down.");
  });

  it("brings back a draft from earlier in this tab", () => {
    saveIntakeDraft({
      stepIndex: 2,
      values: {
        services: ["mobile-app"],
        budget: "25k-plus",
        timeline: "flexible",
        name: "Grace Hopper",
        email: "",
        company: "",
        website: "",
        problem: "",
      },
    });

    render(<IntakeWizard submit={succeed} />);

    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Grace Hopper");
  });

  it("forgets the draft once the request is sent", async () => {
    render(<IntakeWizard submit={succeed} />);
    await completeFirstTwoSteps();
    await fillContactDetails();
    expect(readIntakeDraft()?.values.name).toBe("Grace Hopper");

    await userEvent.click(screen.getByRole("button", { name: "Send request" }));

    await screen.findByRole("heading", { name: "Request received." });
    expect(readIntakeDraft()).toBeUndefined();
  });

  it("asks the browser to confirm leaving only while answers are unsent", async () => {
    render(<IntakeWizard submit={succeed} />);
    const leaving = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leaving()).toBe(false);

    await completeFirstTwoSteps();
    expect(leaving()).toBe(true);

    await fillContactDetails();
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    await screen.findByRole("heading", { name: "Request received." });
    expect(leaving()).toBe(false);
  });
});
