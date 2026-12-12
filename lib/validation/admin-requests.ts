import { z } from "zod";
import { adminRequestsTabs, type AdminRequestsTab } from "@/lib/routes";

const adminRequestsTabSchema = z.enum(adminRequestsTabs).catch("projects");

// The `tab` query param only picks which list to show, so anything unknown
// shows the default one.
export const parseAdminRequestsTab = (value: unknown): AdminRequestsTab =>
  adminRequestsTabSchema.parse(value);
