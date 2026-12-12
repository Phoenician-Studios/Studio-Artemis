import { redirect } from "next/navigation";
import { portalRequestsHref } from "@/lib/routes";

// The change list moved into the Requests page; old links and bookmarks land
// on its tab. The Requests page checks the session itself.
const PortalWorkItemsPage = () => redirect(portalRequestsHref("changes"));

export default PortalWorkItemsPage;
