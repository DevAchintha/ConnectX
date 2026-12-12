
const express = require("express");
const router = express.Router();

const {
  sendMessage,
  sendAttachment,
  getMessages,
  getRecentConversations,
  markMessagesAsRead,
  deleteMessageForMe,
  deleteMessageForEveryone,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// Send text message
router.post("/send", protect, sendMessage);

// Upload and send attachment
router.post("/upload", protect, upload.single("file"), sendAttachment);

// Get recent conversations
router.get("/conversations", protect, getRecentConversations);

// Mark messages as read
router.put("/read/:senderId", protect, markMessagesAsRead);

// Delete message for me
router.delete("/:messageId/me", protect, deleteMessageForMe);

// Delete message for everyone
router.delete("/:messageId/everyone", protect, deleteMessageForEveryone);

// Get chat messages
router.get("/:userId", protect, getMessages);

module.exports = router;
