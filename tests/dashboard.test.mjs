import assert from "node:assert/strict";
import { test } from "node:test";

const CLIENT = process.env.CLIENT_URL_TEST ?? "http://localhost:3000";

async function visit(path, cookie = "") {
  const res = await fetch(CLIENT + path, { redirect: "manual", headers: { cookie } });
  const body = await res.text();
  const redirectTo =
    res.headers.get("location") ?? body.match(/NEXT_REDIRECT;\w+;([^;]+);/)?.[1] ?? "";
  return { status: res.status, redirectTo };
}

async function cookieFor(path, body) {
  const res = await fetch(`${CLIENT}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: CLIENT },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, 200);
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

test("guest is sent to login", async () => {
  const { redirectTo } = await visit("/dashboard/customer");
  assert.match(redirectTo, /\/login/);
});

test("customer can open the dashboard", async () => {
  const cookie = await cookieFor("sign-up/email", {
    name: "Dash Test",
    email: `dash${Date.now()}@example.com`,
    password: "Test@12345",
  });
  const { status, redirectTo } = await visit("/dashboard/customer", cookie);
  assert.equal(status, 200);
  assert.equal(redirectTo, "");
});

test("manager cannot open customer dashboard", async () => {
  const cookie = await cookieFor("sign-in/email", {
    email: process.env.MANAGER_EMAIL,
    password: process.env.MANAGER_PASSWORD,
  });
  const { redirectTo } = await visit("/dashboard/customer", cookie);
  assert.match(redirectTo, /\/unauthorized/);
}); 