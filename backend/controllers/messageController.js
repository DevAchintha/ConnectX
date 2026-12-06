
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

        // Emit real-time message to receiver
            const io = req.app.get("io");

            io.to(receiver).emit("receiveMessage", newMessage);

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


const getMessages = async (req, res) => {
    try {
        const { userId } = req.params;

        // Validate user ID
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        // Find messages between logged-in user and selected user
        const messages = await Message.find({
            $or: [
                {
                    sender: req.user._id,
                    receiver: userId
                },
                {
                    sender: userId,
                    receiver: req.user._id
                }
            ]
        }).sort({ createdAt: 1 });

        return res.status(200).json({
            success: true,
            message: "Messages fetched successfully",
            count: messages.length,
            messages
        });

    } catch (error) {
        console.error("Get Messages Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};


const markMessagesAsRead = async (req, res) => {
    try {
        const { senderId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(senderId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sender ID"
            });
        }

        const result = await Message.updateMany(
            {
                sender: senderId,
                receiver: req.user._id,
                isRead: false
            },
            {
                $set: { isRead: true }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Messages marked as read",
            updatedCount: result.modifiedCount
        });

    } catch (error) {
        console.error("Mark Messages Read Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};



module.exports = {
    sendMessage,
    getMessages,
    markMessagesAsRead
};

