import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  WorkItemForm,
  type AddWorkItem,
} from "@/components/work-items/work-item-form";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const renderForm = (onAdd: AddWorkItem) => {
  const user = userEvent.setup();
  render(<WorkItemForm onAdd={onAdd} />);
  return user;
};

const pick = async (
  user: ReturnType<typeof userEvent.setup>,
  field: string,
  option: string,
) => {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
};

const fillRequiredFields = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText("Where"), "Header + footer");
  await user.type(
    screen.getByLabelText("Exact change"),
    "Add the phone number.",
  );
};

describe("WorkItemForm", () => {
  it("sends the item and clears the form for the next one", async () => {
    const onAdd = vi.fn<AddWorkItem>(async () => ({ status: "success" }));
    const user = renderForm(onAdd);

    await pick(user, "Type", "Bug");
    await pick(user, "Priority", "Quick win");
    await fillRequiredFields(user);
    await user.type(
      screen.getByLabelText("Done when / dependency (optional)"),
      "Tapping it calls us.",
    );
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith({
      kind: "bug",
      priority: "quick_win",
      where: "Header + footer",
      change: "Add the phone number.",
      doneWhen: "Tapping it calls us.",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Added to your list as To do.",
    );
    expect(screen.getByLabelText("Where")).toHaveValue("");
    expect(screen.getByLabelText("Exact change")).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Type" })).toHaveTextContent(
      "Feature",
    );
  });

  it("starts as a feature with priority next", async () => {
    const onAdd = vi.fn<AddWorkItem>(async () => ({ status: "success" }));
    const user = renderForm(onAdd);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "feature", priority: "next" }),
    );
  });

  it("points at each missing field before calling the server", async () => {
    const onAdd = vi.fn<AddWorkItem>();
    const user = renderForm(onAdd);

    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText("Say where on your site this goes."),
    ).toBeVisible();
    expect(screen.getByText("Describe the change.")).toBeVisible();
    expect(screen.getByLabelText("Where")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("names the limit when the change runs long", async () => {
    const onAdd = vi.fn<AddWorkItem>();
    const user = renderForm(onAdd);

    await user.type(screen.getByLabelText("Where"), "Home");
    await user.click(screen.getByLabelText("Exact change"));
    await user.paste("x".repeat(2001));
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText("Use 2,000 characters or fewer."),
    ).toBeVisible();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("shows the server's error and keeps what was typed", async () => {
    const onAdd = vi.fn<AddWorkItem>(async () => ({
      status: "error",
      message: "We couldn't add the item. Please try again.",
    }));
    const user = renderForm(onAdd);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't add the item.",
    );
    expect(screen.getByLabelText("Where")).toHaveValue("Header + footer");
  });

  it("tells the client the studio owns the status from here", () => {
    renderForm(vi.fn());

    expect(
      screen.getByText(/can't edit an item after you send it/),
    ).toBeVisible();
  });
});
