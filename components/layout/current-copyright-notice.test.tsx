import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CurrentCopyrightNotice } from "@/components/layout/current-copyright-notice";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

describe("CurrentCopyrightNotice", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stamps the notice with the current year", async () => {
    render(await CurrentCopyrightNotice());

    expect(
      screen.getByText("© 2027 Studio Artemis LLC. All rights reserved."),
    ).toBeInTheDocument();
  });
});
