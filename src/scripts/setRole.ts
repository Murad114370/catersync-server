import { closeDB, connectDB, db } from "../config/db.js";

const [email, role] = process.argv.slice(2);
if (!email || !role || !["customer", "manager", "admin"].includes(role)) {
  console.log("Usage: npx tsx src/scripts/setRole.ts you@example.com manager");
  process.exit(1);
}

await connectDB();
const result = await db.collection("user").updateOne({ email: email.toLowerCase() }, { $set: { role } });
console.log(result.matchedCount ? `${email} is now ${role}` : "No user found. Register first.");
await closeDB();