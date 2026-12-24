import { paidInFullUpToCents } from "@/lib/agreements/first-payment";
import {
  extraPagePriceCents,
  includedPages,
  monthlyItems,
  oneTimeItems,
} from "@/lib/content/price-list";
import {
  computerSkillsQuestion,
  ownershipQuestion,
  type Question,
  searchRankingQuestion,
} from "@/lib/content/questions";
import { formatUsd } from "@/lib/format/currency";
import { installmentCount } from "@/lib/pricing/installments";
import { siteConfig } from "@/lib/site-config";

const priceQuestions: readonly Question[] = [
  {
    question: "What does a website cost?",
    answer: `${formatUsd(oneTimeItems.website.priceCents)} one time for up to ${includedPages} pages. Extra pages are ${formatUsd(extraPagePriceCents)} each. You get the exact price in writing before we start.`,
  },
  {
    question: "Is there a monthly cost?",
    answer: `Yes, ${formatUsd(monthlyItems.hosting.priceCents)} a month for hosting, which every website needs. It covers our servers, the security certificate, updates and backups. Anything else monthly is optional.`,
  },
  {
    question: "When do I pay?",
    answer: `A project of ${formatUsd(paidInFullUpToCents)} or less is paid in full before we begin. A larger one starts with a 50% deposit. You can also split either into ${installmentCount} monthly payments with no interest.`,
  },
];

// The same first questions while prices are hidden.
const unpricedQuestions: readonly Question[] = [
  {
    question: "What does a website cost?",
    answer:
      "It depends on how many pages you need and what you add. You get the exact price in writing before we start.",
  },
  {
    question: "Is there a monthly cost?",
    answer:
      "Yes, for hosting, which every website needs. It covers our servers, the security certificate, updates and backups. Anything else monthly is optional.",
  },
];

const commonQuestions: readonly Question[] = [
  {
    question: "I already have a website. Can you replace it?",
    answer:
      "Yes. We build the new one, then connect the domain name you already own to it.",
  },
  {
    question: "Which towns do you work in?",
    answer: `We are based in ${siteConfig.location} and work with businesses across Calhoun County, including Anniston and Oxford. If you are farther away, call us. We build for businesses outside the county too.`,
  },
  ownershipQuestion,
  searchRankingQuestion,
  computerSkillsQuestion,
];

export const websiteDesignQuestions = (
  showPrices: boolean,
): readonly Question[] => [
  ...(showPrices ? priceQuestions : unpricedQuestions),
  ...commonQuestions,
];
