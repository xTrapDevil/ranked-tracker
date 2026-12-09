// Vercel serverless function: GET /api/contest  (header: x-contest-key: <your password>)
// Returns the private contest details only when the password matches.
// The password and the contest details both live in Vercel environment variables,
// so they never appear in the page, in data.json or in the GitHub repo:
//   CONTEST_KEY     the password you type on the site
//   CONTEST_CONFIG  the contest dates and prizes, as JSON

const crypto = require("crypto");

function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.CONTEST_KEY;
  const raw = process.env.CONTEST_CONFIG;
  if (!key || !raw) {
    return res.status(500).json({ error: "not_set_up", message: "CONTEST_KEY or CONTEST_CONFIG isn't set in Vercel. Add both under Settings > Environment Variables, then redeploy." });
  }
  const given = req.headers["x-contest-key"] || "";
  if (!given || !same(given, key)) {
    return res.status(401).json({ error: "wrong_password", message: "That password isn't right." });
  }
  let cfg;
  try { cfg = JSON.parse(raw); } catch (e) {
    return res.status(500).json({ error: "bad_config", message: "CONTEST_CONFIG in Vercel isn't valid JSON. Paste it again exactly as given." });
  }
  const okDate = s => typeof s === "string" && !Number.isNaN(Date.parse(s));
  const prizes = Array.isArray(cfg.prizes) ? cfg.prizes.filter(p => p && ["games", "wins", "peak"].includes(p.metric) && Number.isFinite(p.amount)) : [];
  if (!okDate(cfg.start) || !okDate(cfg.end) || !prizes.length) {
    return res.status(500).json({ error: "bad_config", message: "CONTEST_CONFIG needs a start, an end and at least one prize." });
  }
  res.status(200).json({
    title: String(cfg.title || "Contest"),
    start: cfg.start,
    end: cfg.end,
    startLabel: String(cfg.startLabel || ""),
    endLabel: String(cfg.endLabel || ""),
    prizes: prizes.map(p => ({ metric: p.metric, label: String(p.label || p.metric), amount: p.amount }))
  });
};
