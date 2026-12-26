import { Router } from "express";
import { z } from "zod";
import { db } from "../../config/db.js";
import { requireRole, verifyAuth } from "../../middlewares/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";

const schema = z.object({
  bookingId: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(500),
});
const reviews = () => db.collection("reviews");

export const reviewRoutes = Router();
const customer = [verifyAuth, requireRole("customer")];

reviewRoutes.get("/", async (_req, res) => {
  const data = await reviews()
    .find({}, { projection: { name: 1, rating: 1, comment: 1 } })
    .sort({ createdAt: -1 })
    .limit(6)
    .toArray();
  res.json({ data });
});

reviewRoutes.get("/mine", customer, async (req: any, res: any) => {
  res.json({ data: await reviews().find({ customerId: toObjectId(req.user.id) }).toArray() });
});

reviewRoutes.post("/", customer, async (req: any, res: any) => {
  const input = schema.parse(req.body);
  const booking = await db.collection("bookings").findOne({
    _id: toObjectId(input.bookingId),
    customerId: toObjectId(req.user.id),
  });
  if (!booking) throw new ApiError(404, "Booking not found");
  if (booking.status !== "completed") throw new ApiError(409, "Review opens after the event is completed");

  const user = await db.collection("user").findOne({ _id: booking.customerId });
  await reviews().insertOne({
    bookingId: booking._id,
    packageId: booking.packageId,
    customerId: booking.customerId,
    name: user?.name,
    rating: input.rating,
    comment: input.comment,
    createdAt: new Date(),
  });
  res.status(201).json({ message: "Review added" });
});