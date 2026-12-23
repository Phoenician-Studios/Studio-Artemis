import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldError } from "@/components/shared/field-error";

describe("FieldError", () => {
  it("announces the message as an alert", () => {
    render(<FieldError id="email-error" message="Enter a valid email." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email.");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "email-error");
  });

  it("renders nothing without a message", () => {
    const { container } = render(<FieldError id="email-error" />);

    expect(container).toBeEmptyDOMElement();
  });
});
