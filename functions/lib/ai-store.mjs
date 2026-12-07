import fs from "node:fs";
import path from "node:path";
import { emptyAiConfig } from "./ai.mjs";
import { httpError } from "./validate.mjs";

const AI_TABLE_SQL =
  "CREATE TABLE IF NOT EXISTS ai_settings (id TEXT PRIMARY KEY, body TEXT NOT NULL, updated_at INTEGER NOT NULL)";

export function createMemoryAiStore(initial = null) {
  let saved = initial ? { ...emptyAiConfig(), ...initial } : null;
  return {
    async getConfig() {
      return saved ? { ...saved, models: [...(saved.models || [])] } : emptyAiConfig();
    },
    async putConfig(config) {
      saved = { ...emptyAiConfig(), ...config, models: [...(config.models || [])] };
      return { ...saved, models: [...saved.models] };
    },
  };
}

export function createFileAiStore(dir) {
  const filePath = path.join(dir, "ai-settings.json");
  return {
    async getConfig() {
      try {
        if (!fs.existsSync(filePath)) return emptyAiConfig();
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        return { ...emptyAiConfig(), ...(parsed || {}) };
      } catch {
        return emptyAiConfig();
      }
    },
    async putConfig(config) {
      fs.mkdirSync(dir, { recursive: true });
      const next = { ...emptyAiConfig(), ...config };
      fs.writeFileSync(filePath, JSON.stringify(next, null, 2), "utf8");
      return next;
    },
  };
}

export function createCloudflareAiStore(env) {
  let ready = null;
  function requireDb() {
    if (!env || !env.CONTENT_DB) {
      throw httpError(503, "Storage is not bound yet. Bind CONTENT_DB before saving AI config.");
    }
    return env.CONTENT_DB;
  }
  function ensureTable(db) {
    if (!ready) {
      const run =
        typeof db.batch === "function"
          ? db.batch([db.prepare(AI_TABLE_SQL)])
          : db.exec(AI_TABLE_SQL + ";");
      ready = Promise.resolve(run).catch((err) => {
        ready = null;
        throw err;
      });
    }
    return ready;
  }

  return {
    async getConfig() {
      if (!env || !env.CONTENT_DB) return emptyAiConfig();
      const db = env.CONTENT_DB;
      await ensureTable(db);
      const row = await db.prepare("SELECT body FROM ai_settings WHERE id = ?").bind("default").first();
      if (!row || !row.body) return emptyAiConfig();
      try {
        return { ...emptyAiConfig(), ...JSON.parse(row.body) };
      } catch {
        return emptyAiConfig();
      }
    },
    async putConfig(config) {
      const db = requireDb();
      await ensureTable(db);
      const next = { ...emptyAiConfig(), ...config };
      await db
        .prepare(
          "INSERT INTO ai_settings (id, body, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at"
        )
        .bind("default", JSON.stringify(next), Number(next.updatedAt) || Date.now())
        .run();
      return next;
    },
  };
}
