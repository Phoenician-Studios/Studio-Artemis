import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearIntakeDraft,
  readIntakeDraft,
  saveIntakeDraft,
  type IntakeDraft,
} from "@/components/intake/intake-draft";

const draft: IntakeDraft = {
  stepIndex: 2,
  values: {
    services: ["mobile-app"],
    budget: "25k-plus",
    timeline: "flexible",
    name: "Grace Hopper",
    email: "grace@",
    company: "",
    website: "",
    problem: "",
  },
};

const blockStorage = () => {
  const blocked = () => {
    throw new DOMException("Storage is disabled", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("intake draft storage", () => {
  it("reads back what it saved", () => {
    saveIntakeDraft(draft);

    expect(readIntakeDraft()).toEqual(draft);
  });

  it("has nothing to restore once cleared", () => {
    saveIntakeDraft(draft);

    clearIntakeDraft();

    expect(readIntakeDraft()).toBeUndefined();
  });

  it("ignores a draft it cannot parse", () => {
    saveIntakeDraft(draft);
    const key = sessionStorage.key(0) ?? "";

    sessionStorage.setItem(key, "{not json");
    expect(readIntakeDraft()).toBeUndefined();

    sessionStorage.setItem(key, JSON.stringify({ stepIndex: "two" }));
    expect(readIntakeDraft()).toBeUndefined();
  });

  it("keeps working when the browser blocks storage", () => {
    blockStorage();

    expect(() => saveIntakeDraft(draft)).not.toThrow();
    expect(readIntakeDraft()).toBeUndefined();
    expect(() => clearIntakeDraft()).not.toThrow();
  });
});
