const express = require("express");
const router = express.Router();

const {
    registerUser,
    verifyEmail,
    loginUser,
    getProfile
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Register route
router.post("/register", registerUser);

// Email verification route
router.post("/verify-email", verifyEmail);

// Login route
router.post("/login", loginUser);

// Protected profile route
router.get("/profile", protect, getProfile);

module.exports = router;

