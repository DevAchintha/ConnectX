const express = require("express");
const router = express.Router();

const {
    registerUser,
    resendVerificationOtp,
    verifyEmail,
    loginUser,
    getProfile
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Register route
router.post("/register", registerUser);

// Resend OTP route
router.post("/resend-otp", resendVerificationOtp);

// Email verification route
router.post("/verify-email", verifyEmail);

// Login route
router.post("/login", loginUser);

// Protected profile route
router.get("/profile", protect, getProfile);

module.exports = router;

