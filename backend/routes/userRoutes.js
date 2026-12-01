

const express = require("express");
const router = express.Router();

const {
    getAllUsers,
    searchUsers,
    getUserProfile,
    updateProfile
} = require("../controllers/userController");

const { protect } = require("../middleware/authMiddleware");

// Search users
router.get("/search", protect, searchUsers);

// Update logged-in user's profile
router.put("/profile", protect, updateProfile);

// Get user profile by ID
router.get("/:id", protect, getUserProfile);

// Get all users
router.get("/", protect, getAllUsers);

module.exports = router;
