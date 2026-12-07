import { createCloudflareStore } from "../lib/cloudflare-store.mjs";
import { createCloudflareAiStore } from "../lib/ai-store.mjs";
import { handleAiRequest } from "../lib/ai.mjs";
import { apiPathname, handleContentRequest } from "../lib/http.mjs";

export async function onRequest(context) {
  const env = context.env || {};
  const pathname = apiPathname(new URL(context.request.url));
  if (pathname.startsWith("/api/ai/") || pathname === "/api/writing/score") {
    const aiStore = createCloudflareAiStore(env);
    return handleAiRequest(context.request, aiStore, env);
  }
  const store = createCloudflareStore(env);
  return handleContentRequest(context.request, store);
}
