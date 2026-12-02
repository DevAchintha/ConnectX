
const express = require("express");
const router = express.Router();

const { sendMessage } = require("../controllers/messageController");
const { protect } = require("../middleware/authMiddleware");

// Send a message
router.post("/send", protect, sendMessage);

module.exports = router;
