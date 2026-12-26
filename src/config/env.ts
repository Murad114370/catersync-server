import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  mongoUri: required("MONGODB_URI"),
  clientUrl: required("CLIENT_URL").replace(/\/$/, ""),
  stripeKey: required("STRIPE_SECRET_KEY"),
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
};