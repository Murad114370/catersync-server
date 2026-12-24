import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(3).max(50),
  description: z.string().trim().min(10).max(300),
  image: z.url(),
});

export const categoryUpdateSchema = categorySchema.partial();

export type CategoryInput = z.infer<typeof categorySchema>;