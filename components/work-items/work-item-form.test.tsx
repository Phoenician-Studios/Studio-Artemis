import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  WorkItemForm,
  type SubmitWorkItem,
} from "@/components/work-items/work-item-form";
import { aWorkItem } from "@/tests/support/portal-fixtures";

// Radix Select relies on browser APIs jsdom leaves out.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const renderForm = (onAdd: SubmitWorkItem) => {
  const user = userEvent.setup();
  render(<WorkItemForm onSubmit={onAdd} />);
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
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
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
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = renderForm(onAdd);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "feature", priority: "next" }),
    );
  });

  it("starts as the given type and keeps it for the next item", async () => {
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = userEvent.setup();
    render(<WorkItemForm onSubmit={onAdd} initialKind="bug" />);

    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "bug" }),
    );
    await screen.findByRole("status");
    expect(screen.getByRole("combobox", { name: "Type" })).toHaveTextContent(
      "Bug",
    );
  });

  it("points at each missing field before calling the server", async () => {
    const onAdd = vi.fn<SubmitWorkItem>();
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
    const onAdd = vi.fn<SubmitWorkItem>();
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
    const onAdd = vi.fn<SubmitWorkItem>(async () => ({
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

  it("leaves the date to the studio", () => {
    renderForm(vi.fn());

    expect(screen.queryByLabelText("Date")).not.toBeInTheDocument();
  });

  it("tells the client the studio owns the status from here", () => {
    renderForm(vi.fn());

    expect(
      screen.getByText(/can't edit an item after you send it/),
    ).toBeVisible();
  });
});

describe("WorkItemForm for admins adding an item", () => {
  it("also sets the status and clears for the next item", async () => {
    const onSubmit = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const user = userEvent.setup();
    render(<WorkItemForm variant="admin" onSubmit={onSubmit} />);

    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "To do",
    );
    expect(screen.queryByLabelText("Order")).not.toBeInTheDocument();
    await pick(user, "Status", "In progress");
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Add item" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "in_progress",
        where: "Header + footer",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Added to the end of the list.",
    );
    expect(screen.getByLabelText("Where")).toHaveValue("");
    expect(
      screen.queryByText(/can't edit an item after you send it/),
    ).not.toBeInTheDocument();
  });

  describe("dating the item", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-13T09:00:00.000Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("starts at today and back-fills an earlier day", async () => {
      const onSubmit = vi.fn<SubmitWorkItem>(async () => ({
        status: "success",
      }));
      const user = userEvent.setup();
      render(<WorkItemForm variant="admin" onSubmit={onSubmit} />);

      const date = screen.getByLabelText("Date");
      expect(date).toHaveValue("2026-12-13");
      expect(date).toHaveAttribute("max", "2026-12-13");
      await user.clear(date);
      await user.type(date, "2025-03-14");
      await fillRequiredFields(user);
      await user.click(screen.getByRole("button", { name: "Add item" }));

      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ createdAt: "2025-03-14" }),
      );
    });

    it("refuses a future day before calling the server", async () => {
      const onSubmit = vi.fn<SubmitWorkItem>();
      const user = userEvent.setup();
      render(<WorkItemForm variant="admin" onSubmit={onSubmit} />);

      await user.clear(screen.getByLabelText("Date"));
      await user.type(screen.getByLabelText("Date"), "2026-12-14");
      await fillRequiredFields(user);
      await user.click(screen.getByRole("button", { name: "Add item" }));

      expect(
        await screen.findByText("Pick today or an earlier day."),
      ).toBeVisible();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });
});

describe("WorkItemForm for admins editing an item", () => {
  const item = aWorkItem({ order: 4, status: "blocked" });

  const renderEdit = (onSubmit: SubmitWorkItem, onSaved = vi.fn()) => {
    const user = userEvent.setup();
    render(
      <WorkItemForm
        variant="edit"
        item={item}
        onSubmit={onSubmit}
        onSaved={onSaved}
      />,
    );
    return { user, onSaved };
  };

  it("starts from the item and saves every field", async () => {
    const onSubmit = vi.fn<SubmitWorkItem>(async () => ({ status: "success" }));
    const { user, onSaved } = renderEdit(onSubmit);

    expect(screen.getByLabelText("Where")).toHaveValue(item.where);
    expect(screen.getByLabelText("Date")).toHaveValue("2026-12-01");
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "Blocked",
    );
    await pick(user, "Type", "Bug");
    await pick(user, "Priority", "Later");
    await pick(user, "Status", "Done");
    await user.clear(screen.getByLabelText("Order"));
    await user.type(screen.getByLabelText("Order"), "2");
    await user.clear(
      screen.getByLabelText("Done when / dependency (optional)"),
    );
    await user.clear(screen.getByLabelText("Date"));
    await user.type(screen.getByLabelText("Date"), "2025-03-14");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onSubmit).toHaveBeenCalledWith({
      kind: "bug",
      priority: "later",
      where: item.where,
      change: item.change,
      doneWhen: "",
      status: "done",
      order: "2",
      createdAt: "2025-03-14",
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it("asks for a whole number order before calling the server", async () => {
    const onSubmit = vi.fn<SubmitWorkItem>();
    const { user } = renderEdit(onSubmit);

    await user.clear(screen.getByLabelText("Order"));
    await user.type(screen.getByLabelText("Order"), "1.5");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Enter a whole number from 1, like 3."),
    ).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("stays open with the server's error", async () => {
    const onSubmit = vi.fn<SubmitWorkItem>(async () => ({
      status: "error",
      message: "This work item no longer exists.",
    }));
    const { user, onSaved } = renderEdit(onSubmit);

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "no longer exists",
    );
    expect(onSaved).not.toHaveBeenCalled();
  });
});
