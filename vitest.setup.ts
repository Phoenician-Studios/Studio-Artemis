import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has no ResizeObserver, and Radix Checkbox measures itself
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
