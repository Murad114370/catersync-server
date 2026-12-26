import assert from "node:assert/strict";
import { after, test } from "node:test";

const CLIENT = process.env.CLIENT_URL_TEST ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:5000";

async function login(path, body) {
  const res = await fetch(`${CLIENT}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: CLIENT },
    body: JSON.stringify(body),
  });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return (await (await fetch(`${CLIENT}/api/auth/token`, { headers: { cookie } })).json()).token;
}

async function call(method, path, token, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const manager = await login("sign-in/email", { email: process.env.MANAGER_EMAIL, password: process.env.MANAGER_PASSWORD });
const customer = await login("sign-up/email", { name: "Pay Test", email: `pay${Date.now()}@example.com`, password: "Test@12345" });

const categories = await call("GET", "/categories", manager);
const pkg = await call("POST", "/packages", manager, {
  name: `Pay Test ${Date.now()}`,
  description: "A temporary package used only for testing",
  categoryId: categories.body.data[0]._id,
  images: ["https://picsum.photos/600/400"],
  pricePerPerson: 500,
  minGuests: 10,
  menuItems: [{ name: "Kacchi", description: "Mutton kacchi biryani", category: "Main Course" }],
});
const booking = await call("POST", "/bookings", customer, {
  packageId: pkg.body.data._id,
  eventType: "Wedding",
  eventDate: new Date(Date.now() + 30 * 86400000).toISOString(),
  location: "Test Hall, Chattogram",
  guestCount: 20,
});
const bookingId = booking.body.data._id;
after(() => call("DELETE", `/packages/${pkg.body.data._id}`, manager));

const pay = (token) => call("POST", "/payments/checkout", token, { bookingId });

test("cannot pay before completion", async () => {
  assert.equal((await pay(customer)).status, 409);
});

test("completed booking gets one checkout session", async () => {
  for (const status of ["confirmed", "preparation", "in_progress", "completed"]) {
    await call("PATCH", `/bookings/${bookingId}/status`, manager, { status });
  }
  assert.equal((await pay(manager)).status, 403);
  const first = await pay(customer);
  assert.equal(first.status, 200);
  assert.equal((await pay(customer)).body.url, first.body.url);
  console.log("\nPay with test card:\n" + first.body.url);
});

test("fake webhook is rejected", async () => {
  const res = await fetch(`${API}/api/payments/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "stripe-signature": "fake" },
    body: "{}",
  });
  assert.equal(res.status, 400);
});