import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  GrantAdminForm,
  type GrantAdmin,
} from "@/components/admin/grant-admin-form";

const renderForm = (onGrant: GrantAdmin) => {
  const user = userEvent.setup();
  render(<GrantAdminForm onGrant={onGrant} />);
  return user;
};

const succeed = () =>
  vi.fn<GrantAdmin>(async () => ({
    status: "success",
    email: "grace@example.com",
  }));

describe("GrantAdminForm", () => {
  it("makes the account an admin and says when it takes effect", async () => {
    const onGrant = succeed();
    const user = renderForm(onGrant);

    await user.type(screen.getByLabelText("Email"), "Grace@Example.com");
    await user.click(screen.getByRole("button", { name: "Make admin" }));

    expect(onGrant).toHaveBeenCalledWith({ email: "Grace@Example.com" });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "grace@example.com is now an admin. They were signed out and get admin access the next time they sign in.",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("checks the email before asking the server", async () => {
    const onGrant = succeed();
    const user = renderForm(onGrant);

    await user.type(screen.getByLabelText("Email"), "grace");
    await user.click(screen.getByRole("button", { name: "Make admin" }));

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeVisible();
    expect(onGrant).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the grant fails", async () => {
    const onGrant = vi.fn<GrantAdmin>(async () => ({
      status: "error",
      message:
        "No account uses grace@example.com yet. Ask them to sign up first.",
    }));
    const user = renderForm(onGrant);

    await user.type(screen.getByLabelText("Email"), "grace@example.com");
    await user.click(screen.getByRole("button", { name: "Make admin" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No account uses grace@example.com yet.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
