
const express = require("express");
const router = express.Router();

const {
    getAllUsers,
    searchUsers
} = require("../controllers/userController");

const { protect } = require("../middleware/authMiddleware");

// Search users
router.get("/search", protect, searchUsers);

// Get all users
router.get("/", protect, getAllUsers);

module.exports = router;
