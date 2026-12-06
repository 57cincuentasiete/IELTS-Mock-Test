import { createCloudflareStore } from "../lib/cloudflare-store.mjs";
import { handleContentRequest } from "../lib/http.mjs";

export async function onRequest(context) {
  const store = createCloudflareStore(context.env || {});
  return handleContentRequest(context.request, store);
}
