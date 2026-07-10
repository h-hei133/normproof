export type OrderedRecord = {
  createdAt: string;
  id: string;
};

export function compareCreatedAtAndId(a: OrderedRecord, b: OrderedRecord): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
