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
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const admin = await login("sign-in/email", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
const manager = await login("sign-in/email", { email: process.env.MANAGER_EMAIL, password: process.env.MANAGER_PASSWORD });
const customer = await login("sign-up/email", { name: "Test Customer", email: `test${Date.now()}@example.com`, password: "Test@12345" });

const image = "https://picsum.photos/600/400";
const name = `Test ${Date.now()}`;
let categoryId, packageId;

after(async () => {
  if (packageId) await call("DELETE", `/packages/${packageId}`, admin);
  if (categoryId) await call("DELETE", `/categories/${categoryId}`, admin);
});

test("only admin can create category", async () => {
  const data = { name, description: "Temporary test category", image };
  assert.equal((await call("POST", "/categories", customer, data)).status, 403);
  const res = await call("POST", "/categories", admin, data);
  assert.equal(res.status, 201);
  categoryId = res.body.data._id;
  assert.equal((await call("POST", "/categories", admin, data)).status, 409);
});

test("manager creates package with menu", async () => {
  const data = {
    name, description: "A temporary package used only for testing", categoryId,
    images: [image], pricePerPerson: 500, minGuests: 50,
    menuItems: [{ name: "Kacchi", description: "Mutton kacchi biryani", category: "Main Course" }],
  };
  assert.equal((await call("POST", "/packages", customer, data)).status, 403);
  assert.equal((await call("POST", "/packages", manager, { ...data, pricePerPerson: -1 })).status, 400);
  const res = await call("POST", "/packages", manager, data);
  assert.equal(res.status, 201);
  packageId = res.body.data._id;
});

test("search, filter and sort work", async () => {
  const query = `search=${encodeURIComponent(name)}&category=${categoryId}&minPrice=400&maxPrice=600&sort=price_asc`;
  const res = await call("GET", `/packages?${query}`);
  assert.equal(res.body.total, 1);
  assert.equal((await call("GET", `/packages?category=${categoryId}&minPrice=900`)).body.total, 0);
});

test("partial update keeps other fields", async () => {
  await call("PATCH", `/packages/${packageId}`, manager, { isAvailable: false });
  const res = await call("PATCH", `/packages/${packageId}`, manager, { pricePerPerson: 550 });
  assert.equal(res.body.data.isAvailable, false);
  assert.equal(res.body.data.pricePerPerson, 550);
});

test("unavailable package is hidden from public", async () => {
  assert.equal((await call("GET", `/packages/${packageId}`)).status, 404);
});

test("category in use cannot be deleted", async () => {
  assert.equal((await call("DELETE", `/categories/${categoryId}`, admin)).status, 409);
});

test("deleted package disappears", async () => {
  assert.equal((await call("DELETE", `/packages/${packageId}`, manager)).status, 200);
  assert.equal((await call("GET", `/packages/manage/${packageId}`, manager)).status, 404);
});