import type { RequestHandler } from "express";
import { createBookingSchema, statusSchema } from "./booking.schema.js";
import * as service from "./booking.service.js";

type ById = RequestHandler<{ id: string }>;

export const list: RequestHandler = async (req, res) => {
  res.json({ data: await service.list(req.user!) });
};
export const getOne: ById = async (req, res) => {
  res.json({ data: await service.getOne(req.params.id, req.user!) });
};
export const create: RequestHandler = async (req, res) => {
  res.status(201).json({ data: await service.create(createBookingSchema.parse(req.body), req.user!) });
};
export const changeStatus: ById = async (req, res) => {
  const { status } = statusSchema.parse(req.body);
  res.json({ data: await service.changeStatus(req.params.id, status, req.user!) });
};
export const cancel: ById = async (req, res) => {
  res.json({ data: await service.cancel(req.params.id, req.user!) });
};