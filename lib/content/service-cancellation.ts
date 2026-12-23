import { serviceKindOf } from "@/lib/content/monthly-services";
import { subscriptionNameOf } from "@/lib/content/plan-offers";
import { catalogPlans } from "@/lib/stripe/catalog";
import { formatUsd } from "@/lib/format/currency";
import { formatLongDate } from "@/lib/format/date";
import type { Subscription } from "@/lib/types/models";
import {
  isSubscriptionRunning,
  otherHostingPlanOf,
  type CancellationChoice,
} from "@/lib/validation/subscription";

export type CancellationOption = {
  choice: CancellationChoice;
  title: string;
  description: string;
  // What the client must confirm before this option goes through.
  acknowledgement?: string;
};

// Everything the warning says before a service is canceled.
export type ServiceCancellation = {
  title: string;
  lead: string;
  consequences: readonly string[];
  // Set when there is more than one way to end the service.
  question?: string;
  // The first is preselected.
  options: readonly [CancellationOption, ...CancellationOption[]];
  paymentTerms: string;
  keepLabel: string;
  cancelLabel: string;
};

type CancellationCopy = Pick<
  ServiceCancellation,
  "lead" | "consequences" | "question" | "options"
> & {
  // The service's name in the title, and in the buttons and the terms.
  titleName: string;
  shortName: string;
  // What it does until then, when "stays on" doesn't fit.
  verb?: "stays on" | "keeps working";
};

const endOption = (acknowledgement?: string): CancellationOption => ({
  choice: "end",
  title: "End it",
  description: "",
  ...(acknowledgement && { acknowledgement }),
});

const offlineAcknowledgement = (end: string) =>
  `I understand my website and booking form go offline on ${end}.`;

const hostingCopy = (
  plan: Subscription,
  end: string,
  otherHosting: Subscription | undefined,
): CancellationCopy => {
  const names =
    plan.plan === "website_hosting"
      ? { titleName: "website hosting", shortName: "hosting" }
      : {
          titleName: subscriptionNameOf(plan),
          shortName: subscriptionNameOf(plan),
        };
  if (otherHosting) {
    return {
      ...names,
      lead: `Your website stays online with ${subscriptionNameOf(otherHosting)}.`,
      consequences: ["You stop paying for hosting twice."],
      options: [endOption()],
    };
  }
  return {
    ...names,
    lead: `Your website goes offline on ${end}.`,
    consequences: [
      "Nobody can visit it, book with you or send you a form.",
      "If you have an admin dashboard, it goes offline too.",
      "Links to your site from Google and your ads stop working.",
      "Your domain name stays yours. You still renew it with the company you registered it with.",
    ],
    options: [endOption(offlineAcknowledgement(end))],
  };
};

const careCopy = (
  end: string,
  otherHosting: Subscription | undefined,
): CancellationCopy => {
  const shared = {
    titleName: "Care Pro",
    shortName: "Care Pro",
    consequences: [
      `We stop content updates, custom features and custom reports on ${end}.`,
      "Send us any requests for this month before then.",
    ],
  };
  if (otherHosting) {
    return {
      ...shared,
      lead: `Your website stays online with ${subscriptionNameOf(otherHosting)}.`,
      options: [endOption()],
    };
  }
  const hostingPrice = formatUsd(catalogPlans.website_hosting.monthlyAmount);
  return {
    ...shared,
    lead: "Your website runs on the hosting inside Care Pro.",
    question: "What should happen to your website?",
    options: [
      {
        choice: "keep_hosting",
        title: `Keep it online for ${hostingPrice} a month`,
        description: `Website hosting starts on ${end}.`,
      },
      {
        choice: "end",
        title: "Take it offline",
        description: "Your website and booking form stop working that day.",
        acknowledgement: offlineAcknowledgement(end),
      },
    ],
  };
};

const receptionistCopy = (end: string): CancellationCopy => ({
  titleName: "the AI phone receptionist",
  shortName: "the receptionist",
  verb: "keeps working",
  lead: `The receptionist stops answering your calls on ${end}.`,
  consequences: [
    "If your phone forwards calls to it, turn forwarding off by then. Otherwise callers may not get through.",
    "You stop getting messages and bookings from calls.",
    "Your business number stays yours.",
  ],
  options: [endOption()],
});

const adsCopy = (end: string): CancellationCopy => ({
  titleName: "Google Ads management",
  shortName: "ads management",
  verb: "keeps working",
  lead: "Canceling this does not stop your ads by itself.",
  consequences: [
    `We stop checking searches and refreshing your ads on ${end}.`,
    "Your Google Ads account and its history stay yours.",
  ],
  question: "What should happen to your ads?",
  options: [
    {
      choice: "pause_ads",
      title: "Pause my ads that day",
      description: "Google stops charging you for new clicks.",
    },
    {
      choice: "leave_ads_running",
      title: "Leave my ads running",
      description:
        "Google keeps charging your card until you pause them yourself.",
    },
  ],
});

// From the Terms: a pay-monthly website stays the studio's unless the client
// pays out the term.
const websiteCopy = (name: string, end: string): CancellationCopy => ({
  titleName: name,
  shortName: name,
  lead: `Your website goes offline on ${end}.`,
  consequences: [
    "If you cancel before your 12th payment, you can pay the remaining months to keep the site. Otherwise it stays with us.",
    "Nobody can visit it, book with you or send you a form.",
  ],
  options: [endOption(offlineAcknowledgement(end))],
});

// The studio names these plans itself, so what they cover is only known to
// it and the client.
const customCopy = (name: string, end: string): CancellationCopy => ({
  titleName: name,
  shortName: name,
  lead: `Everything ${name} covers stops on ${end}.`,
  consequences: [
    "If it covers your website, the website and its booking form go offline that day.",
    "If it covers your phone assistant or your ads, we stop running those too.",
  ],
  options: [endOption()],
});

const copyFor = (
  plan: Subscription,
  end: string,
  plans: readonly Subscription[],
): CancellationCopy => {
  switch (serviceKindOf(plan)) {
    case "hosting":
      return hostingCopy(plan, end, otherHostingPlanOf(plan, plans));
    case "care":
      return careCopy(end, otherHostingPlanOf(plan, plans));
    case "receptionist":
      return receptionistCopy(end);
    case "ads":
      return adsCopy(end);
    case "website":
      return websiteCopy(subscriptionNameOf(plan), end);
    case "custom":
      return customCopy(subscriptionNameOf(plan), end);
  }
};

const paymentTermsFor = (
  plan: Subscription,
  { shortName, verb = "stays on" }: CancellationCopy,
  end: string,
): string => {
  const terms = isSubscriptionRunning(plan.status)
    ? `You have paid until ${end}, so ${shortName} ${verb} until then. We don't refund the rest of the month or charge you for it again.`
    : `It ends on ${end}. We don't make new charges for it, but any invoice already due still needs paying.`;
  return plan.plan === "website_monthly"
    ? terms
    : `${terms} You can undo this before then.`;
};

export const serviceCancellationFor = (
  plan: Subscription,
  plans: readonly Subscription[],
): ServiceCancellation => {
  const end = formatLongDate(plan.currentPeriodEnd);
  const copy = copyFor(plan, end, plans);
  const { titleName, shortName, lead, consequences, question, options } = copy;
  return {
    title: `Cancel ${titleName}?`,
    lead,
    consequences,
    ...(question && { question }),
    options,
    paymentTerms: paymentTermsFor(plan, copy, end),
    keepLabel: `Keep ${shortName}`,
    cancelLabel: `Cancel ${shortName}`,
  };
};
