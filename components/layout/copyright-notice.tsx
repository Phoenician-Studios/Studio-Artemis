"use client";

import { siteConfig } from "@/lib/site-config";

// Reads the clock, so it must render inside <Suspense>: Cache Components
// would otherwise freeze the year into the prerendered page.
export const CopyrightNotice = () => (
  <p>
    © {new Date().getFullYear()} {siteConfig.legalName}. All rights reserved.
  </p>
);
