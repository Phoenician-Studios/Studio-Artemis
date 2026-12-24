"use client";

import { useEffect } from "react";
import { rememberCampaign } from "@/lib/attribution/campaign";

/** Notes the tagged link a visitor arrived by. Renders nothing. */
export const CampaignMemory = () => {
  useEffect(rememberCampaign, []);
  return null;
};
