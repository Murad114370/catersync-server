import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { requireRole, verifyAuth } from "./middlewares/auth.js";
import { errorHandler, notFound } from "./middlewares/errorHandler.js";
import { categoryRoutes } from "./modules/categories/category.routes.js";
import { packageRoutes } from "./modules/packages/package.routes.js";
import { bookingRoutes } from "./modules/bookings/booking.routes.js";
import { notificationRoutes } from "./modules/notifications/notification.routes.js";
import { webhook } from "./modules/payments/payment.controller.js";
import { paymentRoutes } from "./modules/payments/payment.routes.js";
import { reviewRoutes } from "./modules/reviews/review.routes.js";




export const app = express();

app.use(cors({ origin: env.clientUrl }));

// অবশ্যই app.use(express.json()) এর উপরে
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhook);

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ message: "CaterSync API is running" });
});

app.get("/api/me", verifyAuth, (req, res) => {
  res.json({ user: req.user });
});

app.get("/api/admin/ping", verifyAuth, requireRole("admin"), (_req, res) => {
  res.json({ message: "Hello Admin" });
});

app.use("/api/categories", categoryRoutes);
app.use("/api/packages", packageRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/notifications", notificationRoutes);

// notFound এর উপরে
app.use("/api/payments", paymentRoutes);
app.use("/api/reviews", reviewRoutes); 

app.use(notFound);
app.use(errorHandler);

export default app;