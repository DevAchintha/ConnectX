const jwt = require("jsonwebtoken");
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const EmailVerification = require("../models/EmailVerification");
const { sendVerificationEmail } = require("../config/emailService");

// Request Email Verification OTP
const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedUsername = username.trim();

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const pendingVerification = await EmailVerification.findOne({
      email: normalizedEmail,
    });

    if (
      pendingVerification &&
      Date.now() - pendingVerification.lastSentAt.getTime() < 60000
    ) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    const passwordHash = await bcrypt.hash(password, 10);

    await EmailVerification.findOneAndUpdate(
      { email: normalizedEmail },
      {
        username: normalizedUsername,
        passwordHash,
        otpHash,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        attempts: 0,
        lastSentAt: new Date(),
      },
      { upsert: true, new: true, runValidators: true }
    );

    await sendVerificationEmail(normalizedEmail, otp);

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent to your email",
    });
  } catch (error) {
    console.error("Registration OTP Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send verification email",
    });
  }
};
// Resend Email Verification OTP
const resendVerificationOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const verification = await EmailVerification.findOne({
      email: normalizedEmail,
    });

    if (!verification) {
      return res.status(404).json({
        success: false,
        message: "Verification request not found. Please register again.",
      });
    }

    if (Date.now() - verification.lastSentAt.getTime() < 60000) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    verification.otpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    verification.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    verification.attempts = 0;
    verification.lastSentAt = new Date();

    await verification.save();

    await sendVerificationEmail(normalizedEmail, otp);

    return res.status(200).json({
      success: true,
      message: "New verification OTP sent to your email",
    });
  } catch (error) {
    console.error("Resend OTP Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to resend verification email",
    });
  }
};
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Compare password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Verify Email OTP and Create User
const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const verification = await EmailVerification.findOne({
      email: normalizedEmail,
    });

    if (!verification) {
      return res.status(404).json({
        success: false,
        message: "Verification request not found. Please register again.",
      });
    }

    if (verification.expiresAt.getTime() <= Date.now()) {
      await EmailVerification.deleteOne({ _id: verification._id });

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please register again.",
      });
    }

    if (verification.attempts >= 5) {
      await EmailVerification.deleteOne({ _id: verification._id });

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please register again.",
      });
    }

    const submittedOtpHash = crypto
      .createHash("sha256")
      .update(String(otp))
      .digest("hex");

    const isOtpValid = crypto.timingSafeEqual(
      Buffer.from(submittedOtpHash, "hex"),
      Buffer.from(verification.otpHash, "hex")
    );

    if (!isOtpValid) {
      verification.attempts += 1;
      await verification.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      await EmailVerification.deleteOne({ _id: verification._id });

      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const newUser = await User.create({
      username: verification.username,
      email: normalizedEmail,
      password: verification.passwordHash,
    });

    await EmailVerification.deleteOne({ _id: verification._id });

    return res.status(201).json({
      success: true,
      message: "Email verified and account created successfully",
      user: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
      },
    });
  } catch (error) {
    console.error("Email Verification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Email verification failed",
    });
  }
};

const getProfile = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      user: req.user,
    });
  } catch (error) {
    console.error("Get Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
    registerUser,
    resendVerificationOtp,
    verifyEmail,
    loginUser,
    getProfile
};
