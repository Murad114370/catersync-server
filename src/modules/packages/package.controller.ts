import type { RequestHandler } from "express";
import {
  adminUpdatePackageSchema,
  createPackageSchema,
  listQuerySchema,
  updatePackageSchema,
  type UpdatePackageInput,
} from "./package.schema.js";
import * as service from "./package.service.js";

type ById = RequestHandler<{ id: string }>;

export const listPublic: RequestHandler = async (req, res) => {
  res.json(await service.listPublic(listQuerySchema.parse(req.query)));
};

export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listMine(req.user!, listQuerySchema.parse(req.query)));
};

export const listAll: RequestHandler = async (req, res) => {
  res.json(await service.listAll(listQuerySchema.parse(req.query)));
};

export const getPublic: ById = async (req, res) => {
  res.json({ data: await service.getPublicById(req.params.id) });
};

export const getManaged: ById = async (req, res) => {
  res.json({ data: await service.getManaged(req.params.id, req.user!) });
};

export const create: RequestHandler = async (req, res) => {
  const input = createPackageSchema.parse(req.body);
  res.status(201).json({ data: await service.createPackage(input, req.user!) });
};

export const update: ById = async (req, res) => {
  const schema = req.user!.role === "admin" ? adminUpdatePackageSchema : updatePackageSchema;
  const input = schema.parse(req.body) as UpdatePackageInput;
  res.json({ data: await service.updatePackage(req.params.id, input, req.user!) });
};

export const remove: ById = async (req, res) => {
  await service.deletePackage(req.params.id, req.user!);
  res.json({ message: "Package deleted" });
};