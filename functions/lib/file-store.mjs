import fs from "node:fs";
import path from "node:path";
import { newest } from "./shape.mjs";
import { isUuid } from "./validate.mjs";

function clock() {
  const value = Date.now();
  clock.last = value > clock.last ? value : clock.last + 1;
  return clock.last;
}
clock.last = 0;

function readDoc(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeDoc(file, record) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record));
  fs.renameSync(tmp, file);
}

function safeId(id) {
  const value = String(id || "");
  if (!isUuid(value)) {
    const err = new Error("Invalid id");
    err.status = 400;
    throw err;
  }
  return value.toLowerCase();
}

function documentBucket(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const fileOf = (id) => path.join(dir, `${safeId(id)}.json`);
  return {
    list() {
      return fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => readDoc(path.join(dir, name)));
    },
    get(id) {
      const file = fileOf(id);
      if (!fs.existsSync(file)) return null;
      return readDoc(file);
    },
    find(setId, moduleName) {
      return newest(this.list().filter((row) => row.setId === setId && row.module === moduleName));
    },
    save(input) {
      const id = input.id ? safeId(input.id) : crypto.randomUUID();
      const record = {
        id,
        setId: input.setId,
        module: input.module,
        title: input.title,
        body: input.body,
        updatedAt: clock(),
      };
      writeDoc(fileOf(id), record);
      return record;
    },
    remove(id) {
      const file = fileOf(id);
      if (!fs.existsSync(file)) return false;
      fs.unlinkSync(file);
      return true;
    },
  };
}

export function createFileStore(rootDir) {
  const questions = documentBucket(path.join(rootDir, "questions"));
  const answers = documentBucket(path.join(rootDir, "answers"));
  const recordingDir = path.join(rootDir, "recordings");
  fs.mkdirSync(recordingDir, { recursive: true });

  function recordingMetaPath(id) {
    return path.join(recordingDir, `${safeId(id)}.json`);
  }
  function recordingBinPath(id) {
    return path.join(recordingDir, `${safeId(id)}.bin`);
  }

  return {
    async listQuestions() {
      return questions.list();
    },
    async getQuestion(id) {
      return questions.get(id);
    },
    async findQuestion(setId, moduleName) {
      return questions.find(setId, moduleName);
    },
    async putQuestion(input) {
      return questions.save(input);
    },
    async deleteQuestion(id) {
      return questions.remove(id);
    },
    async listAnswers() {
      return answers.list();
    },
    async getAnswer(id) {
      return answers.get(id);
    },
    async findAnswer(setId, moduleName) {
      return answers.find(setId, moduleName);
    },
    async putAnswer(input) {
      return answers.save(input);
    },
    async deleteAnswer(id) {
      return answers.remove(id);
    },
    async listRecordings() {
      return fs
        .readdirSync(recordingDir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => readDoc(path.join(recordingDir, name)));
    },
    async getRecording(id) {
      const metaPath = recordingMetaPath(id);
      const binPath = recordingBinPath(id);
      if (!fs.existsSync(metaPath) || !fs.existsSync(binPath)) return null;
      const meta = readDoc(metaPath);
      meta.bytes = new Uint8Array(fs.readFileSync(binPath));
      return meta;
    },
    async putRecording(input) {
      const id = input.id ? safeId(input.id) : crypto.randomUUID();
      const record = {
        id,
        setId: input.setId,
        module: input.module,
        title: input.title,
        contentType: input.contentType,
        byteSize: input.bytes.byteLength,
        updatedAt: clock(),
      };
      writeDoc(recordingMetaPath(id), record);
      fs.writeFileSync(recordingBinPath(id), input.bytes);
      return { ...record, bytes: input.bytes };
    },
    async deleteRecording(id) {
      const metaPath = recordingMetaPath(id);
      const binPath = recordingBinPath(id);
      const existed = fs.existsSync(metaPath) || fs.existsSync(binPath);
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      if (fs.existsSync(binPath)) fs.unlinkSync(binPath);
      return existed;
    },
  };
}
