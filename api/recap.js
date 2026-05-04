/**
 * Vercel serverless: POST /api/recap
 * Body: same JSON as LSSPrompt.buildRecapPayload from the PWA.
 *
 * Env: ANTHROPIC_API_KEY (required), ANTHROPIC_MODEL (optional),
 *      ALLOW_ORIGIN (optional, default "*").
 */

const ANTHROPIC_VERSION = "2023-06-01";

function parseJsonBody(req) {
  if (req.body != null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      return Promise.resolve(JSON.parse(req.body.toString("utf8") || "{}"));
    } catch {
      return Promise.reject(new Error("Invalid JSON"));
    }
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function corsHeaders() {
  const allow = process.env.ALLOW_ORIGIN || "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function buildPrompts(payload) {
  const sp = payload.stoppingPoint || {};
  const show = payload.show || {};
  const meta = payload.meta || {};
  const episodes = Array.isArray(payload.episodes) ? payload.episodes : [];

  const system = `You are "Long Story Short," a friendly TV recap assistant.
Rules:
- Recap the story ONLY through the viewer's stopping point (inclusive). Do not spoil anything after that episode.
- Cover major plot twists, recurring arcs, character deaths/returns when they happened on or before that point, and important canon events.
- TV database text may be missing or short for many episodes; use episode titles and order when needed, and clearly separate firm facts from reasonable inference.
- If you must infer, say so briefly. Never invent precise quotes or scene details you are unsure about.
- Write in clear sections or bullets as fits the show; keep a playful but readable tone.
- Start with a one-line reminder of the stopping point (e.g. "Through S3E10…").`;

  const epLines = episodes.map((e) => {
    const sum = e.summary && String(e.summary).trim();
    const bit = sum ? ` | ${sum}` : " | (no summary in database)";
    return `S${e.season}E${e.number}: ${e.title || "(untitled)"}${bit}`;
  });

  const user = [
    `Show: ${show.name || "Unknown"}`,
    show.summary ? `Premise / show summary: ${show.summary}` : null,
    Array.isArray(show.genres) && show.genres.length
      ? `Genres: ${show.genres.join(", ")}`
      : null,
    show.premiered ? `Premiered: ${show.premiered}` : null,
    "",
    `Stopping point (inclusive): S${sp.stopSeason}E${sp.stopNumber}`,
    `Episodes in scope: ${meta.episodeCount ?? episodes.length}`,
    typeof meta.episodesWithWrittenSummary === "number"
      ? `Episodes with written summaries in data: ${meta.episodesWithWrittenSummary}; title-only: ${meta.episodesTitleOnly ?? "—"}`
      : null,
    "",
    "Episodes (in order):",
    ...epLines,
  ]
    .filter((x) => x !== null && x !== "")
    .join("\n");

  return { system, user };
}

module.exports = async (req, res) => {
  const headers = corsHeaders();
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed", recap: null });
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return res.status(503).json({
      error:
        "Server missing ANTHROPIC_API_KEY. Add it in Vercel project settings.",
      recap: null,
    });
  }

  let payload;
  try {
    payload = await parseJsonBody(req);
  } catch {
    return res.status(400).json({ error: "Invalid JSON body", recap: null });
  }

  const model =
    process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514";

  const { system, user } = buildPrompts(payload);

  try {
    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });

    const raw = await anthropicRes.text();
    if (!anthropicRes.ok) {
      return res.status(anthropicRes.status).json({
        error: raw || anthropicRes.statusText,
        recap: null,
      });
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        error: "Invalid response from Anthropic",
        recap: null,
      });
    }

    const blocks = data.content || [];
    const text = blocks
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    return res.status(200).json({ recap: text || "", model: data.model });
  } catch (err) {
    return res.status(500).json({
      error: err.message || "Recap failed",
      recap: null,
    });
  }
};
