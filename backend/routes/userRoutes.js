
const express = require("express");
const router = express.Router();

const {
    getAllUsers,
    searchUsers,
    getUserProfile,
    updateProfile,
    uploadProfilePicture
} = require("../controllers/userController");

const { protect } = require("../middleware/authMiddleware");
const profileUpload = require("../middleware/profileUploadMiddleware");

// Search users
router.get("/search", protect, searchUsers);

// Update logged-in user's profile
router.put("/profile", protect, updateProfile);

// Upload profile picture
router.post(
    "/profile-picture",
    protect,
    profileUpload.single("profilePicture"),
    uploadProfilePicture
);

// Get user profile by ID
router.get("/:id", protect, getUserProfile);

// Get all users
router.get("/", protect, getAllUsers);

module.exports = router;
