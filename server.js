const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
// Allow up to 20MB payloads so Host can share photos & short videos live
const io = new Server(server, {
  maxHttpBufferSize: 20 * 1024 * 1024
});

const HOST_PASSWORD = process.env.HOST_PASSWORD || "thevisioncrew@1";
let audienceChatOpen = true;

app.use(express.static(path.join(__dirname, "public")));

io.on("connection", (socket) => {
  socket.isHost = false;

  // Send only chat lock status — zero past history sent when joining or rejoining!
  socket.emit("init", { audienceChatOpen });

  socket.on("verify-host", (password, callback) => {
    if (password === HOST_PASSWORD) {
      socket.isHost = true;
      callback({ ok: true });
    } else {
      callback({ ok: false });
    }
  });

  socket.on("logout-host", () => {
    socket.isHost = false;
  });

  socket.on("send-message", ({ name, text, media }) => {
    const cleanText = (text || "").trim();
    if (!cleanText && !media) return;

    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: socket.isHost ? `${name || "Director RC"} 👑` : name || "Attendee",
      text: cleanText,
      media: socket.isHost ? media || null : null,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    if (socket.isHost) {
      io.emit("new-stage-msg", msg);
    } else {
      if (!audienceChatOpen) return;
      io.emit("new-general", msg);
    }
  });

  socket.on("delete-stage-msg", (msgId) => {
    if (!socket.isHost || !msgId) return;
    io.emit("remove-stage-msg", msgId);
  });

  socket.on("toggle-audience-chat", () => {
    if (!socket.isHost) return;
    audienceChatOpen = !audienceChatOpen;
    io.emit("chat-status", audienceChatOpen);
  });

  socket.on("promote-message", (msg) => {
    if (!socket.isHost || !msg) return;
    io.emit("new-stage-msg", {
      ...msg,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: `Spotlight: ${msg.sender}`
    });
  });

  socket.on("clear-stage", () => {
    if (!socket.isHost) return;
    io.emit("clear-stage-all");
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Project Webinar Chat v2.0 live on http://localhost:${PORT}`);
});
