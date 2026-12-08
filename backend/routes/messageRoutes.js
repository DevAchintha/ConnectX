const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getMessages,
  markMessagesAsRead,
  deleteMessageForMe,
  deleteMessageForEveryone,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");

// Send message
router.post("/send", protect, sendMessage);

// Mark messages as read
router.put("/read/:senderId", protect, markMessagesAsRead);

// Delete message for me
router.delete("/:messageId/me", protect, deleteMessageForMe);

// Delete message for everyone
router.delete("/:messageId/everyone", protect, deleteMessageForEveryone);

// Get chat messages
router.get("/:userId", protect, getMessages);

module.exports = router;