const User = require("../models/User");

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

module.exports = { getAllUsers };