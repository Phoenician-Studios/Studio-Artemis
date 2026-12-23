import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  MonthlyServices,
  type CancelServiceAction,
  type UndoCancellationAction,
} from "@/components/portal/monthly-services";
import type { Subscription } from "@/lib/types/models";
import { aSubscription } from "@/tests/support/portal-fixtures";

const periodEnd = new Date("2027-01-14T00:00:00.000Z");

const care = aSubscription({
  id: "sub_care",
  plan: "care_pro",
  monthlyAmount: 7900,
  currentPeriodEnd: periodEnd,
});

const setup = (plans: Subscription[] = [care]) => {
  const cancelService = vi.fn<CancelServiceAction>(async () => ({
    status: "success",
  }));
  const undoCancellation = vi.fn<UndoCancellationAction>(async () => ({
    status: "success",
  }));
  const services = (shown: Subscription[]) => (
    <MonthlyServices
      plans={shown}
      cancelService={cancelService}
      undoCancellation={undoCancellation}
    />
  );
  const { rerender } = render(services(plans));
  return {
    user: userEvent.setup(),
    cancelService,
    undoCancellation,
    showStored: (stored: Subscription[]) => rerender(services(stored)),
  };
};

const cancelButton = (name: string) =>
  screen.getByRole("button", { name: `Cancel service: ${name}` });
const undoButton = (name: string) =>
  screen.getByRole("button", { name: `Undo cancellation: ${name}` });

describe("MonthlyServices", () => {
  it("lists each service with its price and the monthly total", () => {
    setup([
      care,
      aSubscription({
        id: "sub_ai",
        plan: "ai_assistant",
        monthlyAmount: 9900,
        currentPeriodEnd: periodEnd,
      }),
    ]);

    expect(screen.getByText("$178")).toBeInTheDocument();
    const [first] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("Care Pro");
    expect(first).toHaveTextContent("$79/mo");
    expect(first).toHaveTextContent("Next payment January 14, 2027");
  });

  it("cancels Care Pro but keeps the website online by default", async () => {
    const { user, cancelService } = setup();
    await user.click(cancelButton("Care Pro"));
    const dialog = screen.getByRole("alertdialog", {
      name: "Cancel Care Pro?",
    });
    expect(
      within(dialog).getByRole("button", { name: "Keep Care Pro" }),
    ).toHaveFocus();

    await user.click(
      within(dialog).getByRole("button", { name: "Cancel Care Pro" }),
    );

    expect(cancelService).toHaveBeenCalledWith(
      "sub_care",
      "keep_hosting",
      periodEnd,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Care Pro is canceled. You can undo this until January 14, 2027.",
    );
    expect(screen.getByText("Then $9 a month")).toBeInTheDocument();
    expect(undoButton("Care Pro")).toHaveFocus();
  });

  it("needs a tick before taking a website offline, again after a new choice", async () => {
    const { user, cancelService } = setup();
    await user.click(cancelButton("Care Pro"));
    const confirm = screen.getByRole("button", { name: "Cancel Care Pro" });
    const offline = screen.getByRole("radio", { name: "Take it offline" });

    await user.click(offline);
    expect(confirm).toBeDisabled();
    await user.click(screen.getByRole("checkbox"));
    expect(confirm).toBeEnabled();

    await user.click(screen.getByRole("radio", { name: /Keep it online/ }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(offline);
    expect(confirm).toBeDisabled();

    await user.click(screen.getByRole("checkbox"));
    await user.click(confirm);
    expect(cancelService).toHaveBeenCalledWith("sub_care", "end", periodEnd);
  });

  it("changes nothing when the client keeps the service", async () => {
    const { user, cancelService } = setup();
    await user.click(cancelButton("Care Pro"));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(cancelService).not.toHaveBeenCalled();
    expect(cancelButton("Care Pro")).toHaveFocus();
  });

  it("keeps the dialog open with the reason when canceling fails", async () => {
    const { user, cancelService } = setup();
    cancelService.mockResolvedValue({ status: "error", message: "Try again." });
    await user.click(cancelButton("Care Pro"));
    await user.click(screen.getByRole("button", { name: "Cancel Care Pro" }));

    expect(
      within(screen.getByRole("alertdialog")).getByRole("alert"),
    ).toHaveTextContent("Try again.");
  });

  it("undoes a cancellation", async () => {
    const { user, undoCancellation } = setup([
      { ...care, cancelAt: periodEnd, canceledByClient: true },
    ]);
    expect(screen.getByText("Ends January 14, 2027")).toBeInTheDocument();

    await user.click(undoButton("Care Pro"));

    expect(undoCancellation).toHaveBeenCalledWith("sub_care");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Care Pro is no longer canceled. It renews on January 14, 2027.",
    );
    expect(cancelButton("Care Pro")).toHaveFocus();
  });

  it("says why an undo failed", async () => {
    const { user, undoCancellation } = setup([
      { ...care, cancelAt: periodEnd, canceledByClient: true },
    ]);
    undoCancellation.mockResolvedValue({
      status: "error",
      message: "Email us.",
    });

    await user.click(undoButton("Care Pro"));

    expect(screen.getByRole("alert")).toHaveTextContent("Email us.");
    expect(undoButton("Care Pro")).toBeInTheDocument();
  });

  it("offers no undo for an end the studio scheduled", () => {
    setup([{ ...care, cancelAt: periodEnd }]);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("trusts the stored plan once a newer webhook lands", async () => {
    const { user, showStored } = setup();
    await user.click(cancelButton("Care Pro"));
    await user.click(screen.getByRole("button", { name: "Cancel Care Pro" }));
    expect(undoButton("Care Pro")).toBeInTheDocument();

    showStored([{ ...care, lastEventAt: new Date("2026-11-02T00:00:00Z") }]);

    expect(cancelButton("Care Pro")).toBeInTheDocument();
  });
});
