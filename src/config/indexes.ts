import { db } from "./db.js";

export async function ensureIndexes() {
  await db.collection("categories").createIndex({ nameKey: 1 }, { unique: true });
  await db.collection("packages").createIndex({ managerId: 1 });
  await db.collection("packages").createIndex({ categoryId: 1, pricePerPerson: 1 });
}