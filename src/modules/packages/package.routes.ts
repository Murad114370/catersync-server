import { Router } from "express";
import { requireRole, verifyAuth } from "../../middlewares/auth.js";
import * as controller from "./package.controller.js";

export const packageRoutes = Router();
const manager = [verifyAuth, requireRole("manager")];
const admin = [verifyAuth, requireRole("admin")];
const managerOrAdmin = [verifyAuth, requireRole("manager", "admin")];

// Fixed paths must stay above "/:id"
packageRoutes.get("/mine", manager, controller.listMine);
packageRoutes.get("/all", admin, controller.listAll);
packageRoutes.get("/manage/:id", managerOrAdmin, controller.getManaged);

packageRoutes.get("/", controller.listPublic);
packageRoutes.get("/:id", controller.getPublic);
packageRoutes.post("/", manager, controller.create);
packageRoutes.patch("/:id", managerOrAdmin, controller.update);
packageRoutes.delete("/:id", managerOrAdmin, controller.remove);