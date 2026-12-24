import { Router } from "express";
import { requireRole, verifyAuth } from "../../middlewares/auth.js";
import * as controller from "./category.controller.js";

export const categoryRoutes = Router();
const adminOnly = [verifyAuth, requireRole("admin")];

categoryRoutes.get("/", controller.list);
categoryRoutes.post("/", adminOnly, controller.create);
categoryRoutes.patch("/:id", adminOnly, controller.update);
categoryRoutes.delete("/:id", adminOnly, controller.remove);