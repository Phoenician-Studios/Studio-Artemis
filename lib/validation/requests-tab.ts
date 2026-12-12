import { z } from "zod";
import { requestsTabs, type RequestsTab } from "@/lib/routes";

const requestsTabSchema = z.enum(requestsTabs).catch("projects");

// The `tab` query param only picks which list to show, so anything unknown
// shows the default one.
export const parseRequestsTab = (value: unknown): RequestsTab =>
  requestsTabSchema.parse(value);
