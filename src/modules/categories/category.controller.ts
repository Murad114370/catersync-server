import type { RequestHandler } from "express";
import { categorySchema, categoryUpdateSchema } from "./category.schema.js";
import * as service from "./category.service.js";

export const list: RequestHandler = async (_req, res) => {
  res.json({ data: await service.listCategories() });
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json({ data: await service.createCategory(categorySchema.parse(req.body)) });
};

export const update: RequestHandler<{ id: string }> = async (req, res) => {
  res.json({ data: await service.updateCategory(req.params.id, categoryUpdateSchema.parse(req.body) as never) });
};

export const remove: RequestHandler<{ id: string }> = async (req, res) => {
  await service.deleteCategory(req.params.id);
  res.json({ message: "Category deleted" });
};