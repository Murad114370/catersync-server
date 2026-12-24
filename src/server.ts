import { app } from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { ensureIndexes } from "./config/indexes.js";

await connectDB();
await ensureIndexes();
app.listen(env.port, () => console.log(`Server: http://localhost:${env.port}`));