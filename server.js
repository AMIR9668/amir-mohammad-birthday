const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data", "responses.json");
if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error("Set ADMIN_PASSWORD and SESSION_SECRET environment variables.");
  process.exit(1);
}
fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });

function readRows() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return []; }
}
function writeRows(rows) {
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(rows, null, 2), "utf8");
  fs.renameSync(temp, DATA_FILE);
}
function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function isAdmin(req) {
  const token = req.headers.cookie?.split(";").map(s => s.trim()).find(s => s.startsWith("admin_session="))?.slice("admin_session=".length);
  if (!token) return false;
  const [expires, mac] = token.split(".");
  const payload = "admin:" + expires;
  return Number(expires) > Date.now() && safeEqual(mac || "", sign(payload));
}
function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: "برای ورود دوباره وارد پنل شوید." });
  next();
}

app.post("/api/rsvp", (req, res) => {
  const name = String(req.body.name || "").trim();
  const count = Number(req.body.count);
  const attending = req.body.attending;
  if (name.length < 3 || name.length > 100) return res.status(400).json({ error: "نام و نام خانوادگی را درست وارد کنید." });
  if (!Number.isInteger(count) || count < 1 || count > 30) return res.status(400).json({ error: "تعداد نفرات باید عددی بین ۱ تا ۳۰ باشد." });
  if (attending !== true && attending !== false) return res.status(400).json({ error: "لطفاً وضعیت حضور را انتخاب کنید." });
  const rows = readRows();
  rows.push({
    id: crypto.randomUUID(),
    name, count: attending ? count : 0,
    partySizeEntered: count,
    attending,
    createdAt: new Date().toISOString()
  });
  writeRows(rows);
  res.json({ ok: true });
});

app.post("/api/admin/login", (req, res) => {
  if (!safeEqual(req.body.password || "", ADMIN_PASSWORD)) return res.status(401).json({ error: "رمز عبور اشتباه است." });
  const expires = Date.now() + 8 * 60 * 60 * 1000;
  const token = expires + "." + sign("admin:" + expires);
  res.setHeader("Set-Cookie", `admin_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800; Secure`);
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => {
  res.setHeader("Set-Cookie", "admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure");
  res.json({ ok: true });
});
app.get("/api/admin/responses", requireAdmin, (req, res) => {
  const rows = readRows().sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    rows,
    attendingCount: rows.filter(r => r.attending).length,
    notAttendingCount: rows.filter(r => !r.attending).length,
    guestTotal: rows.filter(r => r.attending).reduce((sum,r) => sum + r.count, 0)
  });
});
app.delete("/api/admin/responses/:id", requireAdmin, (req, res) => {
  writeRows(readRows().filter(r => r.id !== req.params.id));
  res.json({ ok: true });
});
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));

app.listen(PORT, () => console.log(`Invitation site running on port ${PORT}`));