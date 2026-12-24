import { z } from "zod";

const menuItem = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(300),
  category: z.enum(["Appetizer", "Main Course", "Dessert", "Beverage"]),
  image: z.url().optional(),
});

// No defaults here, so that PATCH never overwrites fields that were not sent
const fields = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20).max(2000),
  categoryId: z.string(),
  images: z.array(z.url()).min(1).max(6),
  pricePerPerson: z.number().positive(),
  minGuests: z.number().int().positive(),
  menuItems: z.array(menuItem).min(1).max(50),
  additionalInfo: z.string().trim().max(2000),
  isAvailable: z.boolean(),
});

export const createPackageSchema = fields.extend({
  additionalInfo: fields.shape.additionalInfo.default(""),
  isAvailable: fields.shape.isAvailable.default(true),
});

export const updatePackageSchema = fields.partial();
export const adminUpdatePackageSchema = updatePackageSchema.extend({ isVisible: z.boolean().optional() });

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
});

export type CreatePackageInput = z.infer<typeof createPackageSchema>;
export type UpdatePackageInput = z.infer<typeof adminUpdatePackageSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;