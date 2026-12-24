import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import {
  startGoogleAnalytics,
  trackEvent,
  trackPageView,
} from "@/lib/analytics/google-analytics";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next/script", () => ({
  default: ({ src }: { src: string }) => <i data-testid="script" title={src} />,
}));
vi.mock("@/lib/analytics/google-analytics", () => ({
  startGoogleAnalytics: vi.fn(),
  trackEvent: vi.fn(),
  trackPageView: vi.fn(),
}));

const bookingUrl = "https://cal.example.com/studio";

const setup = (pathname: string) => {
  vi.mocked(usePathname).mockReturnValue(pathname);
  const page = () => (
    <>
      <GoogleAnalytics measurementId="G-TEST123" bookingUrl={bookingUrl} />
      <a href="tel:+12565811214">
        <span>Call us</span>
      </a>
      <a href={bookingUrl}>Book a call</a>
      <a href="mailto:hello@studioartemis.io">Email us</a>
    </>
  );
  const { rerender } = render(page());
  return {
    goTo: (next: string) => {
      vi.mocked(usePathname).mockReturnValue(next);
      rerender(page());
    },
  };
};

describe("GoogleAnalytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom can't follow links.
    window.onclick = (event) => event.preventDefault();
  });

  it("loads Google's script and counts each public page", () => {
    const { goTo } = setup("/website-design");

    expect(screen.getByTestId("script")).toHaveAttribute(
      "title",
      "https://www.googletagmanager.com/gtag/js?id=G-TEST123",
    );
    expect(startGoogleAnalytics).toHaveBeenCalledWith("G-TEST123");
    expect(trackPageView).toHaveBeenCalledTimes(1);

    goTo("/contact");
    expect(trackPageView).toHaveBeenCalledTimes(2);
  });

  it("loads nothing on a private demo page", () => {
    setup("/demo/secret-token");

    expect(screen.queryByTestId("script")).toBeNull();
    expect(startGoogleAnalytics).not.toHaveBeenCalled();
    expect(trackPageView).not.toHaveBeenCalled();
  });

  it("counts taps on the phone number and the booking link only", async () => {
    setup("/");

    await userEvent.click(screen.getByText("Call us"));
    await userEvent.click(screen.getByText("Book a call"));
    await userEvent.click(screen.getByText("Email us"));

    expect(vi.mocked(trackEvent).mock.calls).toEqual([
      ["phone_click"],
      ["booking_click"],
    ]);
  });
});
