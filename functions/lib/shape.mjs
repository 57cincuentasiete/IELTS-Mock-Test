export function questionMeta(record) {
  return {
    id: record.id,
    setId: record.setId,
    module: record.module,
    title: record.title,
    updatedAt: record.updatedAt,
  };
}

export function answerMeta(record) {
  return questionMeta(record);
}

export function recordingMeta(record) {
  return {
    id: record.id,
    setId: record.setId,
    module: record.module,
    title: record.title,
    contentType: record.contentType,
    byteSize: record.byteSize,
    updatedAt: record.updatedAt,
  };
}

export function newest(items) {
  return items.reduce((best, item) => {
    if (!best || item.updatedAt > best.updatedAt) return item;
    return best;
  }, null);
}
