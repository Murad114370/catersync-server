const CLIENT = process.env.CLIENT_URL_TEST ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:5000";
const [id, status] = process.argv.slice(2);

const res = await fetch(`${CLIENT}/api/auth/sign-in/email`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: CLIENT },
  body: JSON.stringify({ email: process.env.MANAGER_EMAIL, password: process.env.MANAGER_PASSWORD }),
});
const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { token } = await (await fetch(`${CLIENT}/api/auth/token`, { headers: { cookie } })).json();

const result = await fetch(`${API}/api/bookings/${id}/status`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ status }),
});
console.log(result.status, (await result.json()).message ?? "updated");