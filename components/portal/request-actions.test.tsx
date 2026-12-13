import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RequestActions } from "@/components/portal/request-actions";

describe("RequestActions", () => {
  it("opens the Projects tab from Start a new project", () => {
    render(<RequestActions current="changes" />);

    const link = screen.getByRole("link", { name: "Start a new project" });
    expect(link).toHaveAttribute("href", "/portal/requests");
    expect(link).toHaveAccessibleDescription(/website, web app/i);
    expect(link).not.toHaveAttribute("aria-current");
  });

  it("opens the Changes & bugs tab from Request a change", () => {
    render(<RequestActions current="changes" />);

    const link = screen.getByRole("link", {
      name: "Request a change or report a bug",
    });
    expect(link).toHaveAttribute("href", "/portal/requests?tab=changes");
    expect(link).toHaveAccessibleDescription(/bulk upload/i);
    expect(link).toHaveAttribute("aria-current", "page");
  });
});
