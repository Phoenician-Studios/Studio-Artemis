import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CopyrightNotice } from "@/components/layout/copyright-notice";

describe("CopyrightNotice", () => {
  it("shows the copyright for the given year", () => {
    render(<CopyrightNotice year={2027} />);

    expect(
      screen.getByText("© 2027 Studio Artemis LLC. All rights reserved."),
    ).toBeInTheDocument();
  });
});
