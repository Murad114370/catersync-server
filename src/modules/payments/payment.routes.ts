import { Router } from "express";
import { requireRole, verifyAuth } from "../../middlewares/auth.js";
import * as controller from "./payment.controller.js";

export const paymentRoutes = Router();

paymentRoutes.get("/", verifyAuth, controller.history);
paymentRoutes.post("/checkout", verifyAuth, requireRole("customer"), controller.checkout);
paymentRoutes.post("/verify", verifyAuth, requireRole("customer"), controller.verify);