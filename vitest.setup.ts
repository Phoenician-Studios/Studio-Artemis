import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has no matchMedia, and GSAP calls it as soon as it loads. Matching
// nothing gives every test the layout used without motion or on small screens.
vi.stubGlobal(
  "matchMedia",
  vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
);

// jsdom has no ResizeObserver either, and Radix Checkbox measures itself
// with one. Nothing in a test resizes, so it never needs to report.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = () => undefined;
    unobserve = () => undefined;
    disconnect = () => undefined;
  },
);

afterEach(() => {
  cleanup();
  // jsdom keeps one sessionStorage per file; a saved draft must not leak
  // into the next test.
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
});
