import { z } from "zod";
import { portalRequestsTabs, type PortalRequestsTab } from "@/lib/routes";

const portalRequestsTabSchema = z.enum(portalRequestsTabs).catch("projects");

// The `tab` query param only picks which list to show, so anything unknown
// shows the default one.
export const parsePortalRequestsTab = (value: unknown): PortalRequestsTab =>
  portalRequestsTabSchema.parse(value);
