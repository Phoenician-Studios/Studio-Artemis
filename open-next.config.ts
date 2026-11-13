import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Nothing revalidates at runtime (no ISR, revalidateTag or revalidatePath), so
// the pages prerendered at build time are served read-only from the Worker's
// static assets. No R2 or KV bindings to provision.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
