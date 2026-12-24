import type { Document } from "mongodb";
import { db } from "../../config/db.js";
import type { Role } from "../../middlewares/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import type { CreatePackageInput, ListQuery, UpdatePackageInput } from "./package.schema.js";

type User = { id: string; role: Role };

const packages = () => db.collection("packages");
const publicFilter = { isDeleted: false, isVisible: true, isAvailable: true };
const sorts = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { pricePerPerson: 1, _id: 1 },
  price_desc: { pricePerPerson: -1, _id: -1 },
} as const;

const withCategory: Document[] = [
  { $lookup: { from: "categories", localField: "categoryId", foreignField: "_id", as: "category" } },
  { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
];

async function paginate(filter: Document, query: ListQuery) {
  const { search, category, minPrice, maxPrice, sort, page, limit } = query;
  if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (category) filter.categoryId = toObjectId(category);
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerPerson = {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    };
  }

  const [data, total] = await Promise.all([
    packages()
      .aggregate([
        { $match: filter },
        { $sort: sorts[sort] },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        ...withCategory,
      ])
      .toArray(),
    packages().countDocuments(filter),
  ]);
  return { data, total, page, totalPages: Math.ceil(total / limit) };
}

export const listPublic = (query: ListQuery) => paginate({ ...publicFilter }, query);
export const listMine = (user: User, query: ListQuery) =>
  paginate({ isDeleted: false, managerId: toObjectId(user.id) }, query);
export const listAll = (query: ListQuery) => paginate({ isDeleted: false }, query);

export async function getPublicById(id: string) {
  const [found] = await packages()
    .aggregate([{ $match: { _id: toObjectId(id), ...publicFilter } }, ...withCategory])
    .toArray();
  if (!found) throw new ApiError(404, "Package not found");

  const [user, profile] = await Promise.all([
    db.collection("user").findOne({ _id: found.managerId }, { projection: { name: 1, image: 1 } }),
    db.collection("managerProfiles").findOne({ userId: found.managerId }),
  ]);
  return { ...found, manager: { name: user?.name, image: user?.image, business: profile } };
}

// Manager can touch only own packages, admin can touch any
function ownerFilter(id: string, user: User) {
  return {
    _id: toObjectId(id),
    isDeleted: false,
    ...(user.role === "manager" && { managerId: toObjectId(user.id) }),
  };
}

export async function getManaged(id: string, user: User) {
  const found = await packages().findOne(ownerFilter(id, user));
  if (!found) throw new ApiError(404, "Package not found");
  return found;
}

async function categoryObjectId(id: string) {
  const _id = toObjectId(id);
  const exists = await db.collection("categories").countDocuments({ _id });
  if (!exists) throw new ApiError(400, "Category does not exist");
  return _id;
}

export async function createPackage(input: CreatePackageInput, user: User) {
  const doc = {
    ...input,
    categoryId: await categoryObjectId(input.categoryId),
    managerId: toObjectId(user.id),
    isVisible: true,
    isDeleted: false,
    createdAt: new Date(),
  };
  const { insertedId } = await packages().insertOne(doc);
  return { ...doc, _id: insertedId };
}

export async function updatePackage(id: string, input: UpdatePackageInput, user: User) {
  const changes: Document = { ...input, updatedAt: new Date() };
  if (input.categoryId) changes.categoryId = await categoryObjectId(input.categoryId);

  const updated = await packages().findOneAndUpdate(
    ownerFilter(id, user),
    { $set: changes },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "Package not found");
  return updated;
}

// Soft delete keeps old booking records safe
export async function deletePackage(id: string, user: User) {
  const { matchedCount } = await packages().updateOne(ownerFilter(id, user), {
    $set: { isDeleted: true, deletedAt: new Date() },
  });
  if (!matchedCount) throw new ApiError(404, "Package not found");
}