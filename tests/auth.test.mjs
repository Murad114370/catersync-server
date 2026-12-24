import assert from "node:assert/strict";
import { test } from "node:test";

const CLIENT = process.env.CLIENT_URL ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:5000";
const email = `test${Date.now()}@example.com`;
const password = "Test@12345";

const call = (path, token) =>
  fetch(`${API}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

const authPost = (path, body) =>
  fetch(`${CLIENT}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: CLIENT },
    body: JSON.stringify(body),
  });

async function getToken(res) {
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const tokenRes = await fetch(`${CLIENT}/api/auth/token`, { headers: { cookie } });
  return (await tokenRes.json()).token;
}

let token;

test("server is running", async () => {
  assert.equal((await call("/")).status, 200);
});

test("no token gives 401", async () => {
  assert.equal((await call("/api/me")).status, 401);
});

test("fake token gives 401", async () => {
  assert.equal((await call("/api/me", "abc.def.ghi")).status, 401);
});

test("new user gets customer role", async () => {
  const res = await authPost("sign-up/email", { name: "Test User", email, password });
  assert.equal(res.status, 200);
  token = await getToken(res);

  const me = await call("/api/me", token);
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.role, "customer");
});

test("customer cannot use admin route", async () => {
  assert.equal((await call("/api/admin/ping", token)).status, 403);
});

test("user cannot register as admin", async () => {
  const res = await authPost("sign-up/email", {
    name: "Hacker", email: `hack${Date.now()}@example.com`, password, role: "admin",
  });
  if (!res.ok) return; // rejected, which is fine
  const me = await call("/api/me", await getToken(res));
  assert.equal((await me.json()).user.role, "customer");
});