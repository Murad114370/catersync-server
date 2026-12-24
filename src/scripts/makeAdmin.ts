import { closeDB, connectDB, db } from "../config/db.js";

const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.log("Usage: npx tsx src/scripts/makeAdmin.ts you@example.com");
  process.exit(1);
}

await connectDB();
const result = await db.collection("user").updateOne({ email }, { $set: { role: "admin" } });
console.log(result.matchedCount ? `${email} is now admin` : "No user found. Register first.");
await closeDB();