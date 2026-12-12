
const Message = require("../models/Message");
const mongoose = require("mongoose");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const { Readable } = require("stream");

// Upload file buffer to Cloudinary
const uploadToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "connectx/messages",
        resource_type: "auto",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve(result);
      }
    );

    Readable.from(file.buffer).pipe(uploadStream);
  });
};

// Send Message
const sendMessage = async (req, res) => {
  try {
    const { receiver, message } = req.body;

    if (!mongoose.Types.ObjectId.isValid(receiver)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID",
      });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    const receiverUser = await User.findById(receiver);

    if (!receiverUser) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found",
      });
    }

    if (req.user._id.toString() === receiver) {
      return res.status(400).json({
        success: false,
        message: "You cannot send a message to yourself",
      });
    }

    const io = req.app.get("io");

    // Check whether receiver is online
    const receiverRoom = io?.sockets?.adapter?.rooms?.get(receiver);
    const receiverOnline = receiverRoom && receiverRoom.size > 0;

    const newMessage = await Message.create({
      sender: req.user._id,
      receiver,
      message: message.trim(),
      status: receiverOnline ? "delivered" : "sent",
    });

    // Send real-time message to receiver
    if (io) {
      io.to(receiver).emit("receiveMessage", newMessage);

      // Notify sender if message is delivered
      if (receiverOnline) {
        io.to(req.user._id.toString()).emit("messageStatusUpdate", {
          messageId: newMessage._id,
          status: "delivered",
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: newMessage,
    });
  } catch (error) {
    console.error("Send Message Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Send Attachment
const sendAttachment = async (req, res) => {
  try {
    const { receiver } = req.body;
    const file = req.file;

    // Check file
    if (!file) {
      return res.status(400).json({
        success: false,
        message: "Please select a file",
      });
    }

    // Validate receiver ID
    if (!mongoose.Types.ObjectId.isValid(receiver)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID",
      });
    }

    // Check receiver exists
    const receiverUser = await User.findById(receiver);

    if (!receiverUser) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found",
      });
    }

    // Prevent sending files to yourself
    if (req.user._id.toString() === receiver) {
      return res.status(400).json({
        success: false,
        message: "You cannot send a file to yourself",
      });
    }

    // Upload file to Cloudinary
    const uploadResult = await uploadToCloudinary(file);

    // Determine message type
    const messageType = file.mimetype.startsWith("image/")
      ? "image"
      : "file";

    const io = req.app.get("io");

    // Check receiver online status
    const receiverRoom = io?.sockets?.adapter?.rooms?.get(receiver);
    const receiverOnline = receiverRoom && receiverRoom.size > 0;

    // Save attachment message
    const newMessage = await Message.create({
      sender: req.user._id,
      receiver,
      message: file.originalname,
      messageType,
      fileUrl: uploadResult.secure_url,
      fileName: file.originalname,
      fileMimeType: file.mimetype,
      fileSize: file.size,
      status: receiverOnline ? "delivered" : "sent",
    });

    // Send real-time attachment to receiver
    if (io) {
      io.to(receiver).emit("receiveMessage", newMessage);

      // Notify sender if delivered
      if (receiverOnline) {
        io.to(req.user._id.toString()).emit("messageStatusUpdate", {
          messageId: newMessage._id,
          status: "delivered",
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: "Attachment sent successfully",
      data: newMessage,
    });
  } catch (error) {
    console.error("Send Attachment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload attachment",
    });
  }
};

// Get Messages
const getMessages = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const messages = await Message.find({
      $or: [
        {
          sender: req.user._id,
          receiver: userId,
        },
        {
          sender: userId,
          receiver: req.user._id,
        },
      ],
      deletedFor: { $ne: req.user._id },
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      message: "Messages fetched successfully",
      data: messages,
    });
  } catch (error) {
    console.error("Get Messages Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Delete Message For Me
const deleteMessageForMe = async (req, res) => {
  try {
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const userId = req.user._id.toString();

    // Check whether logged-in user is sender or receiver
    if (
      message.sender.toString() !== userId &&
      message.receiver.toString() !== userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this message",
      });
    }

    // Add user to deletedFor only once
    if (!message.deletedFor.some((id) => id.toString() === userId)) {
      message.deletedFor.push(req.user._id);
      await message.save();
    }

    // Notify current user through Socket.IO
    const io = req.app.get("io");

    if (io) {
      io.to(userId).emit("messageDeletedForMe", {
        messageId: message._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully",
    });
  } catch (error) {
    console.error("Delete Message For Me Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Delete Message For Everyone
const deleteMessageForEveryone = async (req, res) => {
  try {
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const userId = req.user._id.toString();

    // Only original sender can delete for everyone
    if (message.sender.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "Only the sender can delete this message for everyone",
      });
    }

    if (message.isDeletedForEveryone) {
      return res.status(400).json({
        success: false,
        message: "Message has already been deleted for everyone",
      });
    }

    // Replace original message content
    message.message = "This message was deleted";
    message.isDeletedForEveryone = true;

    await message.save();

    const io = req.app.get("io");

    // Notify both sender and receiver
    if (io) {
      const deletedMessage = {
        messageId: message._id,
        message: message.message,
        isDeletedForEveryone: true,
      };

      io.to(userId).emit("messageDeletedForEveryone", deletedMessage);

      io.to(message.receiver.toString()).emit(
        "messageDeletedForEveryone",
        deletedMessage
      );
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted for everyone successfully",
      data: {
        messageId: message._id,
        message: message.message,
        isDeletedForEveryone: message.isDeletedForEveryone,
      },
    });
  } catch (error) {
    console.error("Delete Message For Everyone Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Get Recent Conversations
const getRecentConversations = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { receiver: userId }],
          deletedFor: { $ne: userId },
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $addFields: {
          otherUserId: {
            $cond: [{ $eq: ["$sender", userId] }, "$receiver", "$sender"],
          },
        },
      },
      {
        $group: {
          _id: "$otherUserId",
          lastMessage: { $first: "$$ROOT" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiver", userId] },
                    { $ne: ["$status", "read"] },
                    { $ne: ["$isDeletedForEveryone", true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      {
        $unwind: "$user",
      },
      {
        $project: {
          _id: 0,
          user: {
            _id: "$user._id",
            username: "$user.username",
            profilePicture: "$user.profilePicture",
            bio: "$user.bio",
          },
          lastMessage: {
            _id: "$lastMessage._id",
            message: "$lastMessage.message",
            sender: "$lastMessage.sender",
            receiver: "$lastMessage.receiver",
            status: "$lastMessage.status",
            isDeletedForEveryone: "$lastMessage.isDeletedForEveryone",
            createdAt: "$lastMessage.createdAt",
          },
          unreadCount: 1,
        },
      },
      {
        $sort: { "lastMessage.createdAt": -1 },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Recent conversations fetched successfully",
      data: conversations,
    });
  } catch (error) {
    console.error("Get Recent Conversations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Mark Messages as Read
const markMessagesAsRead = async (req, res) => {
  try {
    const { senderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(senderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sender ID",
      });
    }

    const unreadMessages = await Message.find({
      sender: senderId,
      receiver: req.user._id,
      status: { $ne: "read" },
    }).select("_id");

    if (unreadMessages.length > 0) {
      await Message.updateMany(
        {
          sender: senderId,
          receiver: req.user._id,
          status: { $ne: "read" },
        },
        {
          $set: { status: "read" },
        }
      );

      const io = req.app.get("io");

      // Notify original sender that messages have been read
      if (io) {
        io.to(senderId).emit("messageStatusUpdate", {
          messageIds: unreadMessages.map((msg) => msg._id),
          status: "read",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Messages marked as read",
    });
  } catch (error) {
    console.error("Mark Messages Read Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

module.exports = {
  sendMessage,
  sendAttachment,
  getMessages,
  getRecentConversations,
  markMessagesAsRead,
  deleteMessageForMe,
  deleteMessageForEveryone,
};
