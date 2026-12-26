import { closeDB, connectDB, db } from "../config/db.js";

const email = process.argv[2]?.toLowerCase();
await connectDB();
const manager = await db.collection("user").findOne({ email, role: "manager" });
if (!manager) throw new Error("Give a manager email");

// প্রতিটার image নিজের পছন্দের food photo URL দিয়ে বদলাও
const list: [string, number, number][] = [
  ["Wedding", 850, 100],
  ["Corporate", 550, 30],
  ["Birthday Party", 450, 25],
  ["Outdoor Event", 650, 50],
  ["Family Gathering", 400, 20],
];

for (const [type, pricePerPerson, minGuests] of list) {
  const name = `${type} Catering`;
  const image = `https://picsum.photos/seed/${encodeURIComponent(type)}/800/600`;
  const category = await db.collection("categories").findOneAndUpdate(
    { nameKey: name.toLowerCase() },
    { $setOnInsert: { name, nameKey: name.toLowerCase(), description: `Menus for ${type.toLowerCase()} events`, image } },
    { upsert: true, returnDocument: "after" },
  );
  await db.collection("packages").updateOne(
    { name: `${type} Feast`, managerId: manager._id },
    {
      $setOnInsert: {
        description: `A complete menu prepared for your ${type.toLowerCase()} event.`,
        categoryId: category!._id,
        images: [image],
        pricePerPerson,
        minGuests,
        menuItems: [
          { name: "Chicken Roast", description: "Slow cooked spiced chicken", category: "Main Course" },
          { name: "Firni", description: "Creamy rice pudding", category: "Dessert" },
        ],
        additionalInfo: "",
        isAvailable: true,
        isVisible: true,
        isDeleted: false,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
}
console.log("Seed done");
await closeDB();