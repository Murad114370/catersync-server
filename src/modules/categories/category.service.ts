import { db } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";
import { toObjectId } from "../../utils/objectId.js";
import type { CategoryInput } from "./category.schema.js";

const categories = () => db.collection("categories");

export function listCategories() {
  return categories().find().sort({ name: 1 }).toArray();
}

export async function createCategory(input: CategoryInput) {
  const doc = { ...input, nameKey: input.name.toLowerCase(), createdAt: new Date() };
  const { insertedId } = await categories().insertOne(doc);
  return { ...doc, _id: insertedId };
}

export async function updateCategory(id: string, input: Partial<CategoryInput>) {
  const changes = input.name ? { ...input, nameKey: input.name.toLowerCase() } : input;
  const updated = await categories().findOneAndUpdate(
    { _id: toObjectId(id) },
    { $set: { ...changes, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "Category not found");
  return updated;
}

export async function deleteCategory(id: string) {
  const _id = toObjectId(id);
  const used = await db.collection("packages").countDocuments({ categoryId: _id, isDeleted: false });
  if (used) throw new ApiError(409, "Category is used by packages");
  const { deletedCount } = await categories().deleteOne({ _id });
  if (!deletedCount) throw new ApiError(404, "Category not found");
}