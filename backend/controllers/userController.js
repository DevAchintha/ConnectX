
const User = require("../models/User");
const mongoose = require("mongoose");

const getAllUsers = async (req, res) => {
    try {
        const users = await User.find({
            _id: { $ne: req.user._id }
        }).select("-password");

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",
            count: users.length,
            users
        });
    } catch (error) {
        console.error("Get All Users Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

const searchUsers = async (req, res) => {
    try {
        const { username } = req.query;

        if (!username || !username.trim()) {
            return res.status(400).json({
                success: false,
                message: "Username search query is required"
            });
        }

        const users = await User.find({
            username: {
                $regex: username.trim(),
                $options: "i"
            },
            _id: { $ne: req.user._id }
        }).select("-password");

        return res.status(200).json({
            success: true,
            message: "Users search completed",
            count: users.length,
            users
        });
    } catch (error) {
        console.error("Search Users Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

const getUserProfile = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findById(id).select(
            "username profilePicture bio createdAt"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "User profile fetched successfully",
            user
        });
    } catch (error) {
        console.error("Get User Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { username, bio, profilePicture } = req.body;

        const updates = {};

        if (username !== undefined) {
            if (!username.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Username cannot be empty"
                });
            }

            updates.username = username.trim();
        }

        if (bio !== undefined) {
            updates.bio = bio.trim();
        }

        if (profilePicture !== undefined) {
            updates.profilePicture = profilePicture;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No profile fields provided"
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password");

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: updatedUser
        });
    } catch (error) {
        console.error("Update Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

// Upload profile picture
const uploadProfilePicture = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a profile picture"
            });
        }

        const profilePicture = `/uploads/profiles/${req.file.filename}`;

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: { profilePicture } },
            { new: true, runValidators: true }
        ).select("-password");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile picture uploaded successfully",
            user: updatedUser
        });
    } catch (error) {
        console.error("Upload Profile Picture Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

module.exports = {
    getAllUsers,
    searchUsers,
    getUserProfile,
    updateProfile,
    uploadProfilePicture
};
