// Load environment variables FIRST
require("dotenv").config({ override: true });

const dns = require("node:dns");
const http = require("http");
const express = require("express");
const cors = require("cors");
const path = require("path");

// Use public DNS servers for MongoDB Atlas SRV lookup
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// Routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const messageRoutes = require("./routes/messageRoutes");

// Database
const connectDB = require("./config/db");

// Socket.IO
const initializeSocket = require("./socket/socket");

const app = express();
const server = http.createServer(app);
const io = initializeSocket(server);

app.set("io", io);

// Middleware
app.use(
  cors({
    origin: "http://localhost:5173",
  }),
);

app.use(express.json());

// Serve locally stored attachments
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);

// Connect MongoDB
connectDB();

// Test API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to ConnectX API",
  });
});

// Start Server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`ConnectX server running on port ${PORT}`);
});
