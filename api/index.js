const express = require("express");
const path = require("path");

const app = express();
const publicDir = path.join(process.cwd(), "public");

app.use(express.json({ limit: "15mb" }));
app.use(express.static(publicDir));

const HOST_PASSWORD = process.env.HOST_PASSWORD || "thevisioncrew@1";

let stageMessages = [];
let generalMessages = [];
let audienceChatOpen = true;

app.get("/", (req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.post("/api/verify-host", (req, res) => {
  const ok = req.body && req.body.password === HOST_PASSWORD;
  res.json({ ok });
});

app.get("/api/sync", (req, res) => {
  const since = Number(req.query.since || 0);
  res.json({
    now: Date.now(),
    audienceChatOpen,
    stageMessages: stageMessages.filter((m) => m.ts > since),
    generalMessages: generalMessages.filter((m) => m.ts > since),
    stageIds: stageMessages.map((m) => m.id)
  });
});

app.post("/api/send", (req, res) => {
  const { password, name, text, media } = req.body || {};
  const isHost = password === HOST_PASSWORD;
  const cleanText = (text || "").trim();
  if (!cleanText && !media) return res.json({ ok: false });

  const msg = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    sender: isHost ? `${name || "Director RC"}` : name || "Attendee",
    text: cleanText,
    media: isHost ? media || null : null,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };

  if (isHost) {
    stageMessages.push(msg);
    if (stageMessages.length > 15) stageMessages.shift();
  } else {
    if (!audienceChatOpen) return res.json({ ok: false });
    generalMessages.push(msg);
    if (generalMessages.length > 100) generalMessages.shift();
  }
  res.json({ ok: true, msg });
});

app.post("/api/control", (req, res) => {
  const { password, action, msgId, msg } = req.body || {};
  if (password !== HOST_PASSWORD) return res.status(403).json({ ok: false });

  if (action === "delete-stage") {
    stageMessages = stageMessages.filter((m) => m.id !== msgId);
  } else if (action === "clear-stage") {
    stageMessages = [];
  } else if (action === "toggle-chat") {
    audienceChatOpen = !audienceChatOpen;
  } else if (action === "promote" && msg) {
    stageMessages.push({
      ...msg,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ts: Date.now(),
      sender: `Spotlight: ${msg.sender}`
    });
  }
  res.json({ ok: true, audienceChatOpen });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Project Webinar Chat live on http://localhost:${PORT}`));
}

module.exports = app;
