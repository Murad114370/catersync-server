import assert from "node:assert/strict";
import { test } from "node:test";

const CLIENT = process.env.CLIENT_URL_TEST ?? "http://localhost:3000";

const login = await fetch(`${CLIENT}/api/auth/sign-in/email`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: CLIENT },
  body: JSON.stringify({ email: process.env.MANAGER_EMAIL, password: process.env.MANAGER_PASSWORD }),
});
const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

test("manager pages open", async () => {
  for (const path of ["", "/packages", "/packages/new", "/bookings", "/events"]) {
    const res = await fetch(`${CLIENT}/dashboard/manager${path}`, { headers: { cookie }, redirect: "manual" });
    assert.equal(res.status, 200, path);
  }
});

test("guest cannot upload", async () => {
  const res = await fetch(`${CLIENT}/api/upload`, { method: "POST", body: new FormData() });
  assert.equal(res.status, 401);
});

test("empty upload is rejected", async () => {
  const res = await fetch(`${CLIENT}/api/upload`, { method: "POST", body: new FormData(), headers: { cookie } });
  assert.equal(res.status, 400);
});