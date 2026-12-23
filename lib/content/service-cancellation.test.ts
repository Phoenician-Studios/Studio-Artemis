import { describe, expect, it } from "vitest";
import { serviceCancellationFor } from "@/lib/content/service-cancellation";
import type { Subscription } from "@/lib/types/models";
import { aSubscription } from "@/tests/support/portal-fixtures";

const cancellationOf = (
  overrides: Partial<Subscription>,
  others: readonly Subscription[] = [],
) => {
  const plan = aSubscription({
    currentPeriodEnd: new Date("2027-01-14T00:00:00.000Z"),
    ...overrides,
  });
  return serviceCancellationFor(plan, [plan, ...others]);
};

describe("serviceCancellationFor", () => {
  it("makes the client accept that ending hosting takes their site offline", () => {
    const cancellation = cancellationOf({ plan: "website_hosting" });

    expect(cancellation).toMatchObject({
      title: "Cancel website hosting?",
      lead: "Your website goes offline on January 14, 2027.",
      keepLabel: "Keep hosting",
      cancelLabel: "Cancel hosting",
    });
    expect(cancellation.options).toEqual([
      expect.objectContaining({
        choice: "end",
        acknowledgement:
          "I understand my website and booking form go offline on January 14, 2027.",
      }),
    ]);
    expect(cancellation.paymentTerms).toBe(
      "You have paid until January 14, 2027, so hosting stays on until then. We don't refund the rest of the month or charge you for it again. You can undo this before then.",
    );
  });

  it("offers to keep the website online first when Care Pro ends", () => {
    const { question, options } = cancellationOf({ plan: "care_pro" });

    expect(question).toBe("What should happen to your website?");
    expect(options.map(({ choice, title }) => [choice, title])).toEqual([
      ["keep_hosting", "Keep it online for $9 a month"],
      ["end", "Take it offline"],
    ]);
    expect(options[0].acknowledgement).toBeUndefined();
    expect(options[1]?.acknowledgement).toMatch(/go offline/);
  });

  it("asks what to do with the ads, pausing them by default", () => {
    const { lead, options } = cancellationOf({ plan: "ads_management" });

    expect(lead).toBe("Canceling this does not stop your ads by itself.");
    expect(options.map(({ choice }) => choice)).toEqual([
      "pause_ads",
      "leave_ads_running",
    ]);
  });

  it("warns about call forwarding", () => {
    const { title, consequences } = cancellationOf({ plan: "ai_assistant" });

    expect(title).toBe("Cancel the AI phone receptionist?");
    expect(consequences.join(" ")).toMatch(/turn forwarding off/);
  });

  it.each(["website_hosting", "care_pro"] as const)(
    "doesn't warn of an outage when another service hosts the site (%s)",
    (plan) => {
      const other = aSubscription({ id: "sub_2", plan: "care_essential" });
      const { lead, question, options } = cancellationOf({ plan }, [other]);

      expect(lead).toBe("Your website stays online with Care Essential.");
      expect(question).toBeUndefined();
      expect(options).toEqual([
        expect.not.objectContaining({ acknowledgement: expect.anything() }),
      ]);
    },
  );

  it("still warns when the other hosting service is ending too", () => {
    const end = new Date("2027-01-10T00:00:00.000Z");
    const other = aSubscription({
      id: "sub_2",
      plan: "care_pro",
      currentPeriodEnd: end,
      cancelAt: end,
    });

    expect(cancellationOf({ plan: "website_hosting" }, [other]).lead).toMatch(
      /goes offline/,
    );
  });

  it("warns in general terms about a plan the studio named", () => {
    const { title, lead } = cancellationOf({
      plan: "custom",
      name: "Website care",
    });

    expect(title).toBe("Cancel Website care?");
    expect(lead).toBe(
      "Everything Website care covers stops on January 14, 2027.",
    );
  });

  it("offers no undo on a pay-monthly website's fixed term", () => {
    expect(
      cancellationOf({ plan: "website_monthly" }).paymentTerms,
    ).not.toMatch(/undo/);
  });

  it("doesn't promise no more charges while an invoice is overdue", () => {
    const { paymentTerms } = cancellationOf({
      plan: "care_pro",
      status: "past_due",
    });

    expect(paymentTerms).toMatch(/already due still needs paying/);
    expect(paymentTerms).not.toMatch(/You have paid/);
  });
});
