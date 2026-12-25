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
  assert.equal(res.status, 200, `auth failed for ${body.email}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const tokenRes = await fetch(`${CLIENT}/api/auth/token`, { headers: { cookie } });
  return (await tokenRes.json()).token;
}

async function call(method, path, token, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const signUp = (tag) =>
  login("sign-up/email", { name: tag, email: `${tag}${Date.now()}@example.com`, password: "Test@12345" });

const manager = await login("sign-in/email", { email: process.env.MANAGER_EMAIL, password: process.env.MANAGER_PASSWORD });
const customer = await signUp("customer");
const stranger = await signUp("stranger");

const categories = await call("GET", "/categories", manager);
const pkg = await call("POST", "/packages", manager, {
  name: `Booking Test ${Date.now()}`,
  description: "A temporary package used only for testing",
  categoryId: categories.body.data[0]._id,
  images: ["https://picsum.photos/600/400"],
  pricePerPerson: 500,
  minGuests: 50,
  menuItems: [{ name: "Kacchi", description: "Mutton kacchi biryani", category: "Main Course" }],
});
const packageId = pkg.body.data._id;
after(() => call("DELETE", `/packages/${packageId}`, manager));

const data = {
  packageId,
  eventType: "Wedding",
  eventDate: new Date(Date.now() + 30 * 86400000).toISOString(),
  location: "Test Hall, Chattogram",
  guestCount: 100,
};
const book = (extra = {}) => call("POST", "/bookings", customer, { ...data, ...extra });
const setStatus = (id, status) => call("PATCH", `/bookings/${id}/status`, manager, { status, paymentStatus: "paid" });

test("guest count and date are validated", async () => {
  assert.equal((await book({ guestCount: 10 })).status, 400);
  assert.equal((await book({ eventDate: "2020-01-01" })).status, 400);
});

test("server calculates the total amount", async () => {
  const res = await book({ totalAmount: 1 });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.totalAmount, 50000);
  const id = res.body.data._id;

  assert.equal((await call("GET", `/bookings/${id}`, stranger)).status, 404);
  assert.equal((await call("PATCH", `/bookings/${id}/cancel`, customer)).status, 200);
});

test("status must follow the workflow", async () => {
  const id = (await book()).body.data._id;
  assert.equal((await setStatus(id, "completed")).status, 409);
  assert.equal((await setStatus(id, "confirmed")).status, 200);
  assert.equal((await call("PATCH", `/bookings/${id}/cancel`, customer)).status, 409);

  for (const status of ["preparation", "in_progress", "completed"]) {
    assert.equal((await setStatus(id, status)).status, 200);
  }
  const res = await call("GET", `/bookings/${id}`, customer);
  assert.equal(res.body.data.paymentStatus, "pending");
});

test("customer gets notifications", async () => {
  const res = await call("GET", "/notifications", customer);
  assert.ok(res.body.data.some((n) => n.message.includes("confirmed")));
});