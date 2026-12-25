import { Router } from "express";
import { requireRole, verifyAuth } from "../../middlewares/auth.js";
import * as controller from "./booking.controller.js";

export const bookingRoutes = Router();
bookingRoutes.use(verifyAuth);

bookingRoutes.get("/", controller.list);
bookingRoutes.get("/:id", controller.getOne);
bookingRoutes.post("/", requireRole("customer"), controller.create);
bookingRoutes.patch("/:id/status", requireRole("manager"), controller.changeStatus);
bookingRoutes.patch("/:id/cancel", requireRole("customer"), controller.cancel);