import { waitUntil } from "@vercel/functions";
import type { RequestHandler } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { stripe } from "../../config/stripe.js";
import { ApiError } from "../../utils/ApiError.js";
import * as service from "./payment.service.js";

export const checkout: RequestHandler = async (req, res) => {
  const { bookingId } = z.object({ bookingId: z.string() }).parse(req.body);
  res.json({ url: await service.checkout(bookingId, req.user!.id, req.user!.email) });
};

export const verify: RequestHandler = async (req, res) => {
  const { sessionId } = z.object({ sessionId: z.string().startsWith("cs_") }).parse(req.body);
  res.json({ paid: await service.verify(sessionId, req.user!.id) });
};

export const history: RequestHandler = async (req, res) => {
  res.json({ data: await service.history(req.user!) });
};

export const webhook: RequestHandler = async (req, res) => {
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"] as string, env.webhookSecret);
  } catch {
    throw new ApiError(400, "Invalid signature");
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    waitUntil(
      service.fulfil(event.data.object as Parameters<typeof service.fulfil>[0]).catch(console.error)
    );
  }
  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    await service.markFailed(event.data.object.id);
  }
  res.json({ received: true });
};