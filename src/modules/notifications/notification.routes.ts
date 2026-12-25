import { Router } from "express";
import { verifyAuth } from "../../middlewares/auth.js";
import * as service from "./notification.service.js";

export const notificationRoutes = Router();
notificationRoutes.use(verifyAuth);

notificationRoutes.get("/", async (req, res) => {
  res.json({ data: await service.listFor(req.user!.id) });
});
notificationRoutes.patch("/read", async (req, res) => {
  await service.markRead(req.user!.id);
  res.json({ message: "Marked as read" });
});