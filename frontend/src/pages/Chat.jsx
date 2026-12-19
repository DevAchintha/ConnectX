
import { useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";

function Chat({ selectedUser }) {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [isTyping, setIsTyping] = useState(false);

    // Attachment states
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const { socket } = useSocket();

    const currentUser = JSON.parse(localStorage.getItem("user"));

    // Fetch previous messages
    useEffect(() => {
        const fetchMessages = async () => {
            try {
                setLoading(true);

                const token = localStorage.getItem("token");

                const response = await fetch(
                    `http://localhost:5000/api/messages/${selectedUser._id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to fetch messages");
                }

                setMessages(data.data);

            } catch (error) {
                console.error("Error fetching messages:", error);
            } finally {
                setLoading(false);
            }
        };

        if (selectedUser?._id) {
            fetchMessages();
        }
    }, [selectedUser]);

    // Listen for incoming real-time messages
    useEffect(() => {
        if (!selectedUser?._id || !currentUser?.id) return;

        const handleReceiveMessage = (message) => {
            if (
                String(message.sender) === String(selectedUser._id) &&
                String(message.receiver) === String(currentUser.id)
            ) {
                setMessages((prev) => [...prev, message]);
            }
        };

        socket.on("receiveMessage", handleReceiveMessage);

        return () => {
            socket.off("receiveMessage", handleReceiveMessage);
        };
    }, [socket, selectedUser?._id, currentUser?.id]);

    // Listen for message status updates
    useEffect(() => {
        const handleMessageStatusUpdate = ({
            messageId,
            messageIds,
            status
        }) => {
            const updatedIds = messageIds || (messageId ? [messageId] : []);

            setMessages((prev) =>
                prev.map((msg) =>
                    updatedIds.some((id) => String(id) === String(msg._id))
                        ? { ...msg, status }
                        : msg
                )
            );
        };

        socket.on("messageStatusUpdate", handleMessageStatusUpdate);

        return () => {
            socket.off("messageStatusUpdate", handleMessageStatusUpdate);
        };
    }, [socket]);

    // Listen for message deletion for everyone
    useEffect(() => {
        const handleMessageDeleted = (deletedMessage) => {
            setMessages((prevMessages) =>
                prevMessages.map((msg) =>
                    String(msg._id) === String(deletedMessage.messageId)
                        ? {
                            ...msg,
                            message: deletedMessage.message,
                            isDeletedForEveryone: true
                        }
                        : msg
                )
            );
        };

        socket.on("messageDeletedForEveryone", handleMessageDeleted);

        return () => {
            socket.off("messageDeletedForEveryone", handleMessageDeleted);
        };
    }, [socket]);

    // Listen for typing events
    useEffect(() => {
        if (!selectedUser?._id) return;

        setIsTyping(false);

        const handleUserTyping = ({ senderId }) => {
            if (String(senderId) === String(selectedUser._id)) {
                setIsTyping(true);
            }
        };

        const handleUserStopTyping = ({ senderId }) => {
            if (String(senderId) === String(selectedUser._id)) {
                setIsTyping(false);
            }
        };

        socket.on("userTyping", handleUserTyping);
        socket.on("userStopTyping", handleUserStopTyping);

        return () => {
            socket.off("userTyping", handleUserTyping);
            socket.off("userStopTyping", handleUserStopTyping);
        };
    }, [socket, selectedUser?._id]);

    // Emit typing and stopTyping events
    useEffect(() => {
        if (!selectedUser?._id || !currentUser?.id) return;

        const typingData = {
            receiverId: selectedUser._id,
            senderId: currentUser.id
        };

        if (!newMessage.trim()) {
            socket.emit("stopTyping", typingData);
            return;
        }

        socket.emit("typing", typingData);

        const timeout = setTimeout(() => {
            socket.emit("stopTyping", typingData);
        }, 1000);

        return () => {
            clearTimeout(timeout);
        };
    }, [newMessage, selectedUser?._id, currentUser?.id, socket]);

    // Mark incoming messages as read
    useEffect(() => {
        if (!selectedUser?._id || !currentUser?.id) return;

        const markMessagesAsRead = async () => {
            try {
                const token = localStorage.getItem("token");

                await fetch(
                    `http://localhost:5000/api/messages/read/${selectedUser._id}`,
                    {
                        method: "PUT",
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );
            } catch (error) {
                console.error("Error marking messages as read:", error);
            }
        };

        markMessagesAsRead();
    }, [selectedUser?._id, currentUser?.id]);

    // Delete message for everyone
    const handleDeleteForEveryone = async (messageId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this message for everyone?"
        );

        if (!confirmed) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `http://localhost:5000/api/messages/${messageId}/everyone`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Message deletion failed");
            }

            setMessages((prevMessages) =>
                prevMessages.map((msg) =>
                    String(msg._id) === String(messageId)
                        ? {
                            ...msg,
                            message: "This message was deleted",
                            isDeletedForEveryone: true
                        }
                        : msg
                )
            );

        } catch (error) {
            console.error("Error deleting message:", error);
            alert(error.message);
        }
    };

    // Delete message for me
    const handleDeleteForMe = async (messageId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this message for you?"
        );

        if (!confirmed) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `http://localhost:5000/api/messages/${messageId}/me`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Message deletion failed");
            }

            setMessages((prevMessages) =>
                prevMessages.filter(
                    (msg) => String(msg._id) !== String(messageId)
                )
            );

        } catch (error) {
            console.error("Error deleting message for me:", error);
            alert(error.message);
        }
    };

    // Send text message
    const handleSendMessage = async (e) => {
        e.preventDefault();

        if (!newMessage.trim() || !selectedUser?._id) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                "http://localhost:5000/api/messages/send",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        receiver: selectedUser._id,
                        message: newMessage
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Message sending failed");
            }

            setMessages((prev) => [...prev, data.data]);
            setNewMessage("");

        } catch (error) {
            console.error("Error sending message:", error);
            alert(error.message);
        }
    };

    // Select attachment
    const handleFileSelect = (e) => {
        const file = e.target.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/gif",
            "image/webp",
            "application/pdf"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Only JPG, PNG, GIF, WEBP and PDF files are allowed.");
            e.target.value = "";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            alert("File size must be less than 10MB.");
            e.target.value = "";
            return;
        }

        setSelectedFile(file);
    };

    // Upload image or PDF attachment
    const handleSendAttachment = async (e) => {
        e.preventDefault();

        if (!selectedFile || !selectedUser?._id) return;

        try {
            setUploading(true);

            const token = localStorage.getItem("token");

            const formData = new FormData();

            formData.append("receiver", selectedUser._id);
            formData.append("file", selectedFile);

            const response = await fetch(
                "http://localhost:5000/api/messages/upload",
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Attachment upload failed");
            }

            setMessages((prev) => [...prev, data.data]);
            setSelectedFile(null);

            const fileInput = document.getElementById("chat-file-input");

            if (fileInput) {
                fileInput.value = "";
            }

        } catch (error) {
            console.error("Error uploading attachment:", error);
            alert(error.message);
        } finally {
            setUploading(false);
        }
    };

    // Display message attachment

// Display message attachment
const renderAttachment = (msg) => {
    if (!msg.fileUrl) return null;

    // Force Cloudinary to download the file
   // Preserve Cloudinary downloads and support local attachment URLs
    // Preserve Cloudinary downloads and support local attachment URLs
    const downloadUrl = msg.fileUrl.includes("/upload/")
        ? msg.fileUrl.replace("/upload/", "/upload/fl_attachment/")
        : msg.fileUrl;

    if (msg.messageType === "image") {
        return (
            <div style={{ marginTop: "8px" }}>
                <a
                    href={msg.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <img
                        src={msg.fileUrl}
                        alt={msg.fileName || "Shared image"}
                        style={{
                            maxWidth: "250px",
                            maxHeight: "250px",
                            objectFit: "contain",
                            borderRadius: "8px",
                            display: "block"
                        }}
                    />
                </a>

                <a
                    href={downloadUrl}
                    style={{ display: "inline-block", marginTop: "6px" }}
                >
                    ⬇ Download Image
                </a>
            </div>
        );
    }

    if (msg.messageType === "file") {
        return (
            <div style={{ marginTop: "8px" }}>
                <a
                    href={downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    📄 {msg.fileName || "Download file"} ⬇
                </a>
            </div>
        );
    }

    return null;
};

    return (
        <div>
            <h2>{selectedUser.username}</h2>

            {/* Messages */}
            <div>
                {loading ? (
                    <p>Loading messages...</p>
                ) : messages.length === 0 ? (
                    <p>No messages yet. Start a conversation!</p>
                ) : (
                    messages.map((msg) => (
                        <div key={msg._id} style={{ marginBottom: "15px" }}>
                            <p>
                                <strong>
                                    {String(msg.sender) === String(currentUser.id)
                                        ? "You"
                                        : selectedUser.username}
                                    :
                                </strong>{" "}

                                {msg.isDeletedForEveryone ? (
                                    <i>This message was deleted</i>
                                ) : (
                                    <>
                                        {msg.messageType === "text" && msg.message}
                                        {renderAttachment(msg)}
                                    </>
                                )}

                                {" "}

                                {String(msg.sender) === String(currentUser.id) &&
                                    !msg.isDeletedForEveryone && (
                                        <>
                                            {msg.status === "read" ? (
                                                <span style={{ color: "#34B7F1" }}>
                                                    ✓✓
                                                </span>
                                            ) : msg.status === "delivered" ? (
                                                <span>✓✓</span>
                                            ) : (
                                                <span>✓</span>
                                            )}
                                        </>
                                    )}
                            </p>

                            {!msg.isDeletedForEveryone && (
                                <button
                                    type="button"
                                    onClick={() => handleDeleteForMe(msg._id)}
                                >
                                    Delete for Me
                                </button>
                            )}

                            {String(msg.sender) === String(currentUser.id) &&
                                !msg.isDeletedForEveryone && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleDeleteForEveryone(msg._id)
                                        }
                                    >
                                        Delete for Everyone
                                    </button>
                                )}
                        </div>
                    ))
                )}
            </div>

            {isTyping && (
                <p>{selectedUser.username} is typing...</p>
            )}

            {/* Attachment selection */}
            <form onSubmit={handleSendAttachment}>
                <input
                    id="chat-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                    onChange={handleFileSelect}
                    disabled={uploading}
                />

                {selectedFile && (
                    <div>
                        <p>
                            Selected: {selectedFile.name}
                        </p>

                        <button
                            type="submit"
                            disabled={uploading}
                        >
                            {uploading ? "Uploading..." : "Send Attachment"}
                        </button>

                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => {
                                setSelectedFile(null);

                                const fileInput = document.getElementById(
                                    "chat-file-input"
                                );

                                if (fileInput) {
                                    fileInput.value = "";
                                }
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                )}
            </form>

            {/* Text message input */}
            <form onSubmit={handleSendMessage}>
                <input
                    type="text"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                />

                <button type="submit">Send</button>
            </form>
        </div>
    );
}

export default Chat;
