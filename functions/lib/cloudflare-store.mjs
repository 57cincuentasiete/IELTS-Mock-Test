import { SCHEMA_SQL } from "./schema.mjs";
import { httpError } from "./validate.mjs";
import { newest } from "./shape.mjs";

let schemaReady = null;

function schemaStatements() {
  return SCHEMA_SQL.split(";")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function ensureSchema(db) {
  if (!schemaReady) {
    const stmts = schemaStatements();
    const run =
      typeof db.batch === "function"
        ? db.batch(stmts.map((s) => db.prepare(s)))
        : db.exec(stmts.join(";\n") + ";");
    schemaReady = Promise.resolve(run).catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

function missingBindings(env) {
  const missing = [];
  if (!env || !env.CONTENT_DB) missing.push("CONTENT_DB");
  if (!env || !env.RECORDINGS) missing.push("RECORDINGS");
  return missing;
}

function parseBody(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw httpError(500, "Stored document could not be read.");
  }
}

function documentFromRow(row) {
  return {
    id: row.id,
    setId: row.set_id,
    module: row.module,
    title: row.title,
    body: parseBody(row.body),
    updatedAt: row.updated_at,
  };
}

function documentMetaFromRow(row) {
  return {
    id: row.id,
    setId: row.set_id,
    module: row.module,
    title: row.title,
    updatedAt: row.updated_at,
  };
}

function recordingFromRow(row) {
  return {
    id: row.id,
    setId: row.set_id,
    module: row.module,
    title: row.title,
    contentType: row.content_type,
    byteSize: row.byte_size,
    updatedAt: row.updated_at,
  };
}

async function listDocuments(db, table) {
  const { results } = await db
    .prepare(
      `SELECT id, set_id, module, title, updated_at FROM ${table} ORDER BY updated_at DESC LIMIT 500`
    )
    .all();
  return (results || []).map(documentMetaFromRow);
}

async function getDocument(db, table, id) {
  const row = await db
    .prepare(`SELECT id, set_id, module, title, body, updated_at FROM ${table} WHERE id = ?`)
    .bind(id)
    .first();
  return row ? documentFromRow(row) : null;
}

async function findDocument(db, table, setId, moduleName) {
  const { results } = await db
    .prepare(
      `SELECT id, set_id, module, title, body, updated_at FROM ${table} WHERE set_id = ? AND module = ? ORDER BY updated_at DESC LIMIT 20`
    )
    .bind(setId, moduleName)
    .all();
  const row = newest(
    (results || []).map((item) => ({
      ...documentFromRow(item),
    }))
  );
  return row;
}

async function putDocument(db, table, input) {
  const id = input.id || crypto.randomUUID();
  const updatedAt = Date.now();
  await db
    .prepare(
      `INSERT INTO ${table} (id, set_id, module, title, body, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         set_id = excluded.set_id,
         module = excluded.module,
         title = excluded.title,
         body = excluded.body,
         updated_at = excluded.updated_at`
    )
    .bind(id, input.setId, input.module, input.title, JSON.stringify(input.body), updatedAt)
    .run();
  return {
    id,
    setId: input.setId,
    module: input.module,
    title: input.title,
    body: input.body,
    updatedAt,
  };
}

async function deleteDocument(db, table, id) {
  const existing = await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first();
  if (!existing) return false;
  await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
  return true;
}

function recordingKey(id) {
  return `recordings/${id}`;
}

export function createCloudflareStore(env) {
  const missing = missingBindings(env);
  if (missing.length) {
    const fail = async () => {
      throw httpError(
        503,
        `Content storage is not configured. Missing ${missing.join(" and ")}.`
      );
    };
    return {
      async listQuestions() {
        return fail();
      },
      async getQuestion() {
        return fail();
      },
      async findQuestion() {
        return fail();
      },
      async putQuestion() {
        return fail();
      },
      async deleteQuestion() {
        return fail();
      },
      async listAnswers() {
        return fail();
      },
      async getAnswer() {
        return fail();
      },
      async findAnswer() {
        return fail();
      },
      async putAnswer() {
        return fail();
      },
      async deleteAnswer() {
        return fail();
      },
      async listRecordings() {
        return fail();
      },
      async getRecording() {
        return fail();
      },
      async putRecording() {
        return fail();
      },
      async deleteRecording() {
        return fail();
      },
    };
  }

  const db = env.CONTENT_DB;
  const bucket = env.RECORDINGS;

  async function ready() {
    await ensureSchema(db);
  }

  return {
    async listQuestions() {
      await ready();
      return listDocuments(db, "questions");
    },
    async getQuestion(id) {
      await ready();
      return getDocument(db, "questions", id);
    },
    async findQuestion(setId, moduleName) {
      await ready();
      return findDocument(db, "questions", setId, moduleName);
    },
    async putQuestion(input) {
      await ready();
      return putDocument(db, "questions", input);
    },
    async deleteQuestion(id) {
      await ready();
      return deleteDocument(db, "questions", id);
    },
    async listAnswers() {
      await ready();
      return listDocuments(db, "answers");
    },
    async getAnswer(id) {
      await ready();
      return getDocument(db, "answers", id);
    },
    async findAnswer(setId, moduleName) {
      await ready();
      return findDocument(db, "answers", setId, moduleName);
    },
    async putAnswer(input) {
      await ready();
      return putDocument(db, "answers", input);
    },
    async deleteAnswer(id) {
      await ready();
      return deleteDocument(db, "answers", id);
    },
    async listRecordings() {
      await ready();
      const { results } = await db
        .prepare(
          `SELECT id, set_id, module, title, content_type, byte_size, updated_at
           FROM recordings ORDER BY updated_at DESC LIMIT 500`
        )
        .all();
      return (results || []).map(recordingFromRow);
    },
    async getRecording(id) {
      await ready();
      const row = await db
        .prepare(
          `SELECT id, set_id, module, title, content_type, byte_size, updated_at
           FROM recordings WHERE id = ?`
        )
        .bind(id)
        .first();
      if (!row) return null;
      const object = await bucket.get(recordingKey(id));
      if (!object) return null;
      const record = recordingFromRow(row);
      record.bytes = new Uint8Array(await object.arrayBuffer());
      return record;
    },
    async putRecording(input) {
      await ready();
      const id = input.id || crypto.randomUUID();
      const updatedAt = Date.now();
      const key = recordingKey(id);
      await bucket.put(key, input.bytes, {
        httpMetadata: { contentType: input.contentType },
      });
      try {
        await db
          .prepare(
            `INSERT INTO recordings (id, set_id, module, title, content_type, byte_size, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               set_id = excluded.set_id,
               module = excluded.module,
               title = excluded.title,
               content_type = excluded.content_type,
               byte_size = excluded.byte_size,
               updated_at = excluded.updated_at`
          )
          .bind(
            id,
            input.setId,
            input.module,
            input.title,
            input.contentType,
            input.bytes.byteLength,
            updatedAt
          )
          .run();
      } catch (err) {
        await bucket.delete(key);
        throw err;
      }
      return {
        id,
        setId: input.setId,
        module: input.module,
        title: input.title,
        contentType: input.contentType,
        byteSize: input.bytes.byteLength,
        bytes: input.bytes,
        updatedAt,
      };
    },
    async deleteRecording(id) {
      await ready();
      const existing = await db.prepare(`SELECT id FROM recordings WHERE id = ?`).bind(id).first();
      if (!existing) return false;
      await db.prepare(`DELETE FROM recordings WHERE id = ?`).bind(id).run();
      await bucket.delete(recordingKey(id));
      return true;
    },
  };
}
