import { z } from "zod";

export const createBookingSchema = z.object({
  packageId: z.string(),
  eventType: z.string().trim().min(3).max(50),
  eventDate: z.coerce.date().refine((d) => d > new Date(), "Event date must be in the future"),
  location: z.string().trim().min(5).max(200),
  guestCount: z.number().int().positive().max(10000),
  note: z.string().trim().max(1000).default(""),
});

export const statusSchema = z.object({
  status: z.enum(["confirmed", "rejected", "preparation", "in_progress", "completed"]),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type NextStatus = z.infer<typeof statusSchema>["status"];