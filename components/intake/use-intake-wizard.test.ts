import { act, renderHook } from "@testing-library/react";
import { useInsertionEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readIntakeDraft,
  saveIntakeDraft,
} from "@/components/intake/intake-draft";
import {
  useIntakeWizard,
  type IntakeValues,
} from "@/components/intake/use-intake-wizard";
import type { ActionResult } from "@/lib/types/action-result";

const success: ActionResult = { status: "success" };

const setup = (
  submit = vi.fn<(values: IntakeValues) => Promise<ActionResult>>(
    async () => success,
  ),
) => ({
  submit,
  ...renderHook(() => useIntakeWizard({ submit })),
});

const fillContactStep = (wizard: ReturnType<typeof useIntakeWizard>) => {
  act(() => wizard.setField("name", "Grace Hopper"));
  act(() => wizard.setField("email", "grace@example.com"));
  act(() => wizard.setField("company", "Navy"));
  act(() => wizard.setField("problem", "We need a booking site."));
};

const reachContactStep = (result: {
  current: ReturnType<typeof useIntakeWizard>;
}) => {
  act(() => result.current.toggleService("website"));
  act(() => result.current.goNext());
  act(() => result.current.selectBudget("5k-10k"));
  act(() => result.current.selectTimeline("asap"));
  act(() => result.current.goNext());
};

describe("useIntakeWizard", () => {
  it("starts on the services step with nothing picked", () => {
    const { result } = setup();

    expect(result.current.step).toBe("services");
    expect(result.current.stepNumber).toBe(1);
    expect(result.current.values.services).toEqual([]);
    expect(result.current.isSubmitted).toBe(false);
  });

  describe("arriving from the quote picker", () => {
    afterEach(() => window.history.replaceState(null, "", "/"));

    const arriveWith = (services: string) =>
      window.history.replaceState(
        null,
        "",
        `/start-project?services=${services}`,
      );

    it("starts with the visitor's picks and drops unknown ones", () => {
      arriveWith("google-ads,nonsense,google-business");

      const { result } = setup();

      expect(result.current.step).toBe("services");
      expect(result.current.values.services).toEqual([
        "google-business",
        "google-ads",
      ]);
    });

    it("keeps the calculator's price until the services change", () => {
      arriveWith("website,logo&price=website.4.logo");

      const { result } = setup();

      expect(result.current.values.priceSelection).toEqual({
        start: "website",
        pages: 4,
        addOns: ["logo"],
      });
      expect(window.location.search).toBe("");

      act(() => result.current.toggleService("logo"));

      expect(result.current.values.priceSelection).toBeUndefined();
    });

    it("picks them up after a link click, where the address changes after the first render", () => {
      const { result } = renderHook(() => {
        // Next.js updates the address in an insertion effect too.
        useInsertionEffect(() => arriveWith("google-ads"), []);
        return useIntakeWizard({ submit: async () => success });
      });

      expect(result.current.values.services).toEqual(["google-ads"]);
      expect(window.location.search).toBe("");
    });

    it("clears the picks from the address, so a reload keeps later changes", () => {
      arriveWith("google-ads");

      const { result } = setup();
      act(() => result.current.toggleService("google-ads"));
      act(() => result.current.toggleService("logo"));

      expect(window.location.search).toBe("");
      expect(readIntakeDraft()?.values.services).toEqual(["logo"]);
    });

    it("replaces a draft's services but keeps its other answers", () => {
      saveIntakeDraft({
        stepIndex: 2,
        values: {
          services: ["mobile-app"],
          name: "Grace Hopper",
          email: "",
          company: "",
          website: "",
          problem: "",
        },
      });
      arriveWith("logo");

      const { result } = setup();

      expect(result.current.step).toBe("services");
      expect(result.current.values.services).toEqual(["logo"]);
      expect(result.current.values.name).toBe("Grace Hopper");
    });
  });

  it("toggles services on and off", () => {
    const { result } = setup();

    act(() => result.current.toggleService("website"));
    act(() => result.current.toggleService("mobile-app"));
    act(() => result.current.toggleService("website"));

    expect(result.current.values.services).toEqual(["mobile-app"]);
  });

  it("stays on a step until it is valid", () => {
    const { result } = setup();

    act(() => result.current.goNext());

    expect(result.current.step).toBe("services");
    expect(result.current.errors.services).toBe("Pick at least one service.");
  });

  it("counts each blocked attempt, so the form can move focus every time", () => {
    const { result } = setup();
    expect(result.current.blockedAttempts).toBe(0);

    act(() => result.current.goNext());
    act(() => result.current.goNext());

    expect(result.current.blockedAttempts).toBe(2);
  });

  it("does not count a step that passes", () => {
    const { result } = setup();

    act(() => result.current.toggleService("website"));
    act(() => result.current.goNext());

    expect(result.current.blockedAttempts).toBe(0);
  });

  it("clears a field's error once it changes", () => {
    const { result } = setup();
    act(() => result.current.goNext());

    act(() => result.current.toggleService("website"));

    expect(result.current.errors.services).toBeUndefined();
  });

  it("moves forward and back while keeping answers", () => {
    const { result } = setup();

    act(() => result.current.toggleService("web-app"));
    act(() => result.current.goNext());
    expect(result.current.step).toBe("plan");
    expect(result.current.stepNumber).toBe(2);

    act(() => result.current.goBack());

    expect(result.current.step).toBe("services");
    expect(result.current.values.services).toEqual(["web-app"]);
  });

  it("asks for both a budget and a timeline", () => {
    const { result } = setup();
    act(() => result.current.toggleService("website"));
    act(() => result.current.goNext());

    act(() => result.current.selectBudget("not-sure"));
    act(() => result.current.goNext());

    expect(result.current.step).toBe("plan");
    expect(result.current.errors).toEqual({
      timeline: "Pick a launch window.",
    });
  });

  it("validates contact details before submitting", () => {
    const { result, submit } = setup();
    reachContactStep(result);

    act(() => result.current.goNext());

    expect(result.current.step).toBe("contact");
    expect(result.current.errors.email).toBe("Enter a valid email address.");
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits every answer from the last step", async () => {
    const { result, submit } = setup();
    reachContactStep(result);
    fillContactStep(result.current);

    await act(async () => result.current.goNext());

    expect(submit).toHaveBeenCalledWith({
      services: ["website"],
      budget: "5k-10k",
      timeline: "asap",
      name: "Grace Hopper",
      email: "grace@example.com",
      company: "Navy",
      website: "",
      problem: "We need a booking site.",
      honeypot: "",
    });
    expect(result.current.isSubmitted).toBe(true);
  });

  it("shows the server's message when submitting fails", async () => {
    const { result } = setup(
      vi.fn(async () => ({ status: "error" as const, message: "Slow down." })),
    );
    reachContactStep(result);
    fillContactStep(result.current);

    await act(async () => result.current.goNext());

    expect(result.current.isSubmitted).toBe(false);
    expect(result.current.submitError).toBe("Slow down.");
  });

  it("keeps the answers and offers email when the request cannot be sent", async () => {
    const { result } = setup(
      vi.fn(async () => {
        throw new Error("Network down");
      }),
    );
    reachContactStep(result);
    fillContactStep(result.current);

    await act(async () => result.current.goNext());

    expect(result.current.isSubmitted).toBe(false);
    expect(result.current.values.name).toBe("Grace Hopper");
    expect(result.current.submitError).toBe(
      "We couldn't send your request. Please try again or email hello@studioartemis.io.",
    );
  });

  it("reports while the request is in flight", async () => {
    let finish: (result: ActionResult) => void = () => {};
    const { result } = setup(
      vi.fn(() => new Promise<ActionResult>((resolve) => (finish = resolve))),
    );
    reachContactStep(result);
    fillContactStep(result.current);

    act(() => result.current.goNext());
    expect(result.current.isSubmitting).toBe(true);

    await act(async () => finish(success));
    expect(result.current.isSubmitting).toBe(false);
  });
});

const blankContactAnswers = {
  name: "",
  email: "",
  company: "",
  website: "",
  problem: "",
};

describe("useIntakeWizard drafts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is clean until the visitor answers something", () => {
    const { result } = setup();
    expect(result.current.isDirty).toBe(false);

    act(() => result.current.toggleService("website"));

    expect(result.current.isDirty).toBe(true);
  });

  it("does not count a filled honeypot as the visitor's work", () => {
    const { result } = setup();

    act(() => result.current.setField("honeypot", "555-0100"));

    expect(result.current.isDirty).toBe(false);
    expect(readIntakeDraft()).toBeUndefined();
  });

  it("saves answers and the current step for this tab, never the honeypot", () => {
    const { result } = setup();

    reachContactStep(result);
    act(() => result.current.setField("name", "Grace"));
    act(() => result.current.setField("honeypot", "555-0100"));

    expect(readIntakeDraft()).toEqual({
      stepIndex: 2,
      values: {
        services: ["website"],
        budget: "5k-10k",
        timeline: "asap",
        name: "Grace",
        email: "",
        company: "",
        website: "",
        problem: "",
      },
    });
    expect(JSON.stringify(sessionStorage)).not.toContain("555-0100");
  });

  it("picks up where the visitor left off", () => {
    saveIntakeDraft({
      stepIndex: 1,
      values: {
        services: ["mobile-app"],
        budget: "not-sure",
        ...blankContactAnswers,
      },
    });

    const { result } = setup();

    expect(result.current.step).toBe("plan");
    expect(result.current.values.services).toEqual(["mobile-app"]);
    expect(result.current.values.budget).toBe("not-sure");
    expect(result.current.values.honeypot).toBe("");
    expect(result.current.isDirty).toBe(true);
  });

  it("never restores past the last step", () => {
    saveIntakeDraft({
      stepIndex: 9,
      values: {
        services: ["website"],
        ...blankContactAnswers,
      },
    });

    const { result } = setup();

    expect(result.current.step).toBe("contact");
  });

  it("forgets the draft once the request is sent", async () => {
    const { result } = setup();
    reachContactStep(result);
    fillContactStep(result.current);
    expect(readIntakeDraft()).toBeDefined();

    await act(async () => result.current.goNext());

    expect(result.current.isSubmitted).toBe(true);
    expect(result.current.isDirty).toBe(false);
    expect(readIntakeDraft()).toBeUndefined();
  });

  it("keeps the draft when sending fails", async () => {
    const { result } = setup(
      vi.fn(async () => ({ status: "error" as const, message: "Slow down." })),
    );
    reachContactStep(result);
    fillContactStep(result.current);

    await act(async () => result.current.goNext());

    expect(readIntakeDraft()?.values.name).toBe("Grace Hopper");
  });

  it("still works when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage is disabled", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is disabled", "SecurityError");
    });

    const { result } = setup();
    act(() => result.current.toggleService("website"));
    act(() => result.current.goNext());

    expect(result.current.step).toBe("plan");
  });
});
