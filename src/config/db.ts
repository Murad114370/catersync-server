import { MongoClient } from "mongodb";
import { env } from "./env.js";

const client = new MongoClient(env.mongoUri);

export const db = client.db('catersync');

export async function connectDB() {
  await client.connect();
  console.log(`MongoDB connected: ${db.databaseName}`);
}

export async function closeDB() {
  await client.close();
}