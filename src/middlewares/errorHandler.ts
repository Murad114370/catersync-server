import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError } from "../utils/ApiError.js";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    res.status(400).json({ message: `${issue?.path.join(".")}: ${issue?.message}`, errors: err.issues });
    return;
  }
  if (err.code === 11000) {
    res.status(409).json({ message: "This item already exists" });
    return;
  }
  const status = err instanceof ApiError ? err.status : (err.status ?? 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Something went wrong" : err.message });
};