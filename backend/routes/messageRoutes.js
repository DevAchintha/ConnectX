
const express = require("express");
const router = express.Router();

const {
    sendMessage,
    getMessages,
    markMessagesAsRead
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");

// Send message
router.post("/send", protect, sendMessage);

// Mark messages as read
router.put("/read/:senderId", protect, markMessagesAsRead);

// Get chat messages
router.get("/:userId", protect, getMessages);

module.exports = router;
