
const Message = require("../models/Message");
const mongoose = require("mongoose");

// Send Message
const sendMessage = async (req, res) => {
    try {
        const { receiver, message } = req.body;

        // Validate receiver ID
        if (!mongoose.Types.ObjectId.isValid(receiver)) {
            return res.status(400).json({
                success: false,
                message: "Invalid receiver ID"
            });
        }

        // Validate message
        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message cannot be empty"
            });
        }

        // Check receiver exists
        const User = require("../models/User");
        const receiverUser = await User.findById(receiver);

        if (!receiverUser) {
            return res.status(404).json({
                success: false,
                message: "Receiver not found"
            });
        }

        // Prevent sending message to yourself
        if (req.user._id.toString() === receiver) {
            return res.status(400).json({
                success: false,
                message: "You cannot send a message to yourself"
            });
        }

        const newMessage = await Message.create({
            sender: req.user._id,
            receiver,
            message: message.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: newMessage
        });

    } catch (error) {
        console.error("Send Message Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

module.exports = {
    sendMessage
};

