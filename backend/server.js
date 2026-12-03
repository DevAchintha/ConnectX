const dns = require("node:dns");
const messageRoutes = require("./routes/messageRoutes");
const http = require("http");
const initializeSocket = require("./socket/socket");
// Use public DNS servers for MongoDB Atlas SRV lookup
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const authRoutes = require("./routes/authRoutes");
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const userRoutes = require("./routes/userRoutes");
const connectDB = require("./config/db");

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
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
// Connect MongoDB
connectDB();
app.use("/api/messages", messageRoutes);
// Test API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to ConnectX API",
  });
});

// Start server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`ConnectX server running on port ${PORT}`);
});

