
const express = require("express");
const router = express.Router();

const { getAllUsers } = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");

// Get all users (Protected)
router.get("/", protect, getAllUsers);

module.exports = router;
