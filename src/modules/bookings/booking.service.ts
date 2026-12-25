import type { Document } from "mongodb";
import { db } from "../../config/db.js";
import type { Role } from "../../middlewares/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { notify } from "../notifications/notification.service.js";
import type { CreateBookingInput, NextStatus } from "./booking.schema.js";

type User = { id: string; role: Role };
const bookings = () => db.collection("bookings");

const previous: Record<NextStatus, string> = {
  confirmed: "pending",
  rejected: "pending",
  preparation: "confirmed",
  in_progress: "preparation",
  completed: "in_progress",
};

// Each role sees only its own bookings, admin sees all
function scope(user: User): Document {
  if (user.role === "admin") return {};
  const key = user.role === "manager" ? "managerId" : "customerId";
  return { [key]: toObjectId(user.id) };
}

function withCustomer(match: Document) {
  return bookings()
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "user",
          localField: "customerId",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1, email: 1 } }],
          as: "customer",
        },
      },
      { $unwind: "$customer" },
    ])
    .toArray();
}

export const list = (user: User) => withCustomer(scope(user));

export async function getOne(id: string, user: User) {
  const [found] = await withCustomer({ _id: toObjectId(id), ...scope(user) });
  if (!found) throw new ApiError(404, "Booking not found");
  return found;
}

export async function create(input: CreateBookingInput, user: User) {
  const pkg = await db.collection("packages").findOne({
    _id: toObjectId(input.packageId),
    isDeleted: false,
    isVisible: true,
    isAvailable: true,
  });
  if (!pkg) throw new ApiError(404, "Package not available");
  if (input.guestCount < pkg.minGuests) throw new ApiError(400, `Minimum ${pkg.minGuests} guests required`);

  const { packageId: _, ...details } = input;
  const doc = {
    ...details,
    packageId: pkg._id,
    managerId: pkg.managerId,
    customerId: toObjectId(user.id),
    packageSnapshot: {
      name: pkg.name,
      image: pkg.images[0],
      pricePerPerson: pkg.pricePerPerson,
      menuItems: pkg.menuItems,
    },
    totalAmount: pkg.pricePerPerson * input.guestCount,
    status: "pending",
    paymentStatus: "pending",
    createdAt: new Date(),
  };
  const { insertedId } = await bookings().insertOne(doc);
  await notify(doc.managerId, `New booking request for ${pkg.name}`);
  return { ...doc, _id: insertedId };
}

export async function changeStatus(id: string, status: NextStatus, user: User) {
  const updated = await bookings().findOneAndUpdate(
    { _id: toObjectId(id), managerId: toObjectId(user.id), status: previous[status] },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(409, "This status change is not allowed");
  await notify(updated.customerId, `${updated.packageSnapshot.name}: booking is now ${status.replace("_", " ")}`);
  return updated;
}

export async function cancel(id: string, user: User) {
  const updated = await bookings().findOneAndUpdate(
    { _id: toObjectId(id), customerId: toObjectId(user.id), status: "pending" },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(409, "Only pending bookings can be cancelled");
  await notify(updated.managerId, `A booking for ${updated.packageSnapshot.name} was cancelled`);
  return updated;
}