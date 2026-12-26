import { db } from "./db.js";

export async function ensureIndexes() {
  await db.collection("categories").createIndex({ nameKey: 1 }, { unique: true });
  await db.collection("packages").createIndex({ managerId: 1 });
  await db.collection("packages").createIndex({ categoryId: 1, pricePerPerson: 1 });
  await db.collection("bookings").createIndex({ customerId: 1, createdAt: -1 });
  await db.collection("bookings").createIndex({ managerId: 1, status: 1 });
  await db.collection("transactions").createIndex({ transactionId: 1 }, { unique: true });
  await db.collection("transactions").createIndex({ sessionId: 1 }, { unique: true });
  await db.collection("reviews").createIndex({ bookingId: 1 }, { unique: true });
}