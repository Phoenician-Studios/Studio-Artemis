import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RefreshWhileSettling } from "@/components/billing/refresh-while-settling";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

beforeEach(() => {
  vi.useFakeTimers();
  refresh.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("RefreshWhileSettling", () => {
  it("re-renders the page every 2 seconds while the webhook is on its way", () => {
    render(<RefreshWhileSettling />);

    vi.advanceTimersByTime(2000);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(4000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("gives up after 30 seconds", () => {
    render(<RefreshWhileSettling />);

    vi.advanceTimersByTime(60_000);

    expect(refresh).toHaveBeenCalledTimes(15);
  });

  it("stops once the page no longer shows it", () => {
    const { unmount } = render(<RefreshWhileSettling />);

    vi.advanceTimersByTime(2000);
    unmount();
    vi.advanceTimersByTime(10_000);

    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
