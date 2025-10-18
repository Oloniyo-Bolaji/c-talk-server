const express = require("express");
const { createServer } = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: [
      "http://localhost:3000",
      // "https://your-app.vercel.app"
    ],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Health check endpoint
app.get("/", (req, res) => {
  res.send("Chat Socket.IO server is running! 🚀");
});

// Socket.io connection handling
io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  socket.on("join_room", (data) => {
    const { roomId, userName, silent } = data;
    socket.join(roomId);

    // Only emit system message if NOT silent
    if (!silent && userName) {
      socket.to(roomId).emit("user_joined", {
        roomId: roomId,
        senderId: "system",
        text: `${userName} joined the room`,
        timestamp: new Date().toISOString(),
        sender: {
          id: "system",
          name: "system",
          email: "",
          image: "",
          username: "system",
        },
      });
      console.log(`📢 ${userName} joined room ${roomId}`);
    } else {
      console.log(`🔇 Silent rejoin to room ${roomId}`);
    }
  });

  socket.on("leave_room", (data) => {
    const { roomId, userName } = data;
    socket.leave(roomId);
    console.log(`${userName} left the room`);
    socket.broadcast.to(roomId).emit("user_left", {
      roomId: roomId,
      senderId: "system",
      text: `${userName} left the room`,
      timestamp: new Date().toISOString(),
      sender: {
        id: "system",
        name: "system",
        email: "",
        image: "",
        username: "system",
      },
    });
  });

  socket.on("user_typing", (data) => {
    const { user, roomId, typing } = data;
    console.log(`${user} is ${typing ? "typing..." : "stopped typing"}`);

    // Broadcast to other users in the same room
    socket.to(roomId).emit("user_typing", {
      user: user,
      roomId: roomId,
      typing: typing,
    });
  });

  socket.on("send_message", (msgPayload) => {
    console.log("💬 New message in room:", msgPayload.roomId);

    // 1. Emit for message display in current chat
    socket.to(msgPayload.roomId).emit("receive_message", msgPayload);

    // 2. Emit for unread counts and last message updates
    socket.to(msgPayload.roomId).emit("new_message", msgPayload);
  });

  // If the creator makes a new room, join automatically
  socket.on("create_room", (room) => {
    socket.join(room.id);
    io.emit("room_created", room);
    socket.broadcast.emit("room_created_notification", room);
    console.log(`📌 Creator ${socket.id} joined room ${room.id}`);
  });

  socket.on("disconnect", () => {
    console.log("❌ User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
  console.log(`✅ Socket.IO server running on port ${PORT}`);
});
