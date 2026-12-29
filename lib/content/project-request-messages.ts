import { siteConfig } from "@/lib/site-config";

export const submissionFailedMessage = `We couldn't send your request. Please try again or email ${siteConfig.email}.`;

// People can be mistaken for bots, so this always offers another way.
export const suspectedBotMessage = `We couldn't confirm this came from a person. Refresh the page and try again, or email ${siteConfig.email}.`;
