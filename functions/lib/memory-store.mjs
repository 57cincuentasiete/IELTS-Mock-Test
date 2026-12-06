import { newest } from "./shape.mjs";

function clock() {
  const value = Date.now();
  clock.last = value > clock.last ? value : clock.last + 1;
  return clock.last;
}
clock.last = 0;

function collection() {
  const rows = new Map();
  return {
    rows,
    list() {
      return [...rows.values()];
    },
    get(id) {
      return rows.get(id) || null;
    },
    find(setId, moduleName) {
      return newest(this.list().filter((row) => row.setId === setId && row.module === moduleName));
    },
    save(record) {
      rows.set(record.id, record);
      return record;
    },
    remove(id) {
      return rows.delete(id);
    },
  };
}

export function createMemoryStore() {
  const questions = collection();
  const answers = collection();
  const recordings = collection();

  function saveDocument(bucket, input) {
    const id = input.id || crypto.randomUUID();
    return bucket.save({
      id,
      setId: input.setId,
      module: input.module,
      title: input.title,
      body: input.body,
      updatedAt: clock(),
    });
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
      return saveDocument(questions, input);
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
      return saveDocument(answers, input);
    },
    async deleteAnswer(id) {
      return answers.remove(id);
    },
    async listRecordings() {
      return recordings.list();
    },
    async getRecording(id) {
      return recordings.get(id);
    },
    async putRecording(input) {
      const id = input.id || crypto.randomUUID();
      return recordings.save({
        id,
        setId: input.setId,
        module: input.module,
        title: input.title,
        contentType: input.contentType,
        byteSize: input.bytes.byteLength,
        bytes: input.bytes,
        updatedAt: clock(),
      });
    },
    async deleteRecording(id) {
      return recordings.remove(id);
    },
  };
}
