
import { useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";
import { apiRequest } from "../services/api";

function Chat({ selectedUser, onBack }) {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [isTyping, setIsTyping] = useState(false);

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

                const response = await apiRequest(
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

                await apiRequest(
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

            const response = await apiRequest(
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

            const response = await apiRequest(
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

            const response = await apiRequest(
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

            const response = await apiRequest(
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
    const renderAttachment = (msg) => {
        if (!msg.fileUrl) return null;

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
        <div className="chat-panel">
            <header className="chat-header">
                <button
                    type="button"
                    className="mobile-back-button"
                    onClick={onBack}
                    aria-label="Back to conversations"
                >
                    ←
                </button>

                <div className="chat-header-user">
                    <div className="user-avatar">
                        {selectedUser.profilePicture ? (
                            <img
                                src={selectedUser.profilePicture}
                                alt={selectedUser.username}
                            />
                        ) : (
                            <span>
                                {selectedUser.username?.charAt(0).toUpperCase()}
                            </span>
                        )}
                    </div>

                    <div>
                        <h2>{selectedUser.username}</h2>
                        <span className="chat-header-status">
                            {isTyping
                                ? "Typing..."
                                : "ConnectX conversation"}
                        </span>
                    </div>
                </div>

                <div className="chat-header-label">
                    <span className="online-dot" />
                    Private chat
                </div>
            </header>

            <div className="chat-messages">
                {loading ? (
                    <div className="chat-placeholder">
                        Loading messages...
                    </div>
                ) : messages.length === 0 ? (
                    <div className="chat-placeholder">
                        <div className="empty-chat-icon">
                            <span>✉</span>
                        </div>
                        <h3>Start a conversation</h3>
                        <p>Send your first message to {selectedUser.username}.</p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isOwn =
                            String(msg.sender) === String(currentUser.id);

                        return (
                            <div
                                key={msg._id}
                                className={`message-row ${isOwn ? "own" : "other"}`}
                            >
                                <div className="message-content">
                                    <div className="message-bubble">
                                        {msg.isDeletedForEveryone ? (
                                            <i className="deleted-message">
                                                This message was deleted
                                            </i>
                                        ) : (
                                            <>
                                                {msg.messageType === "text" && (
                                                    <p>{msg.message}</p>
                                                )}
                                                {renderAttachment(msg)}
                                            </>
                                        )}

                                        {isOwn && !msg.isDeletedForEveryone && (
                                            <span
                                                className={`message-status ${
                                                    msg.status === "read"
                                                        ? "read"
                                                        : ""
                                                }`}
                                            >
                                                {msg.status === "read"
                                                    ? "✓✓"
                                                    : msg.status === "delivered"
                                                        ? "✓✓"
                                                        : "✓"}
                                            </span>
                                        )}
                                    </div>

                                    {!msg.isDeletedForEveryone && (
                                        <div className="message-actions">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleDeleteForMe(msg._id)
                                                }
                                            >
                                                Delete for me
                                            </button>

                                            {isOwn && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeleteForEveryone(msg._id)
                                                    }
                                                >
                                                    Delete for everyone
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}

                {isTyping && (
                    <div className="typing-indicator">
                        <span />
                        <span />
                        <span />
                        <small>{selectedUser.username} is typing...</small>
                    </div>
                )}
            </div>

            <div className="chat-composer-area">
                {selectedFile && (
                    <div className="attachment-preview">
                        <div>
                            <strong>{selectedFile.name}</strong>
                            <span>
                                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                            </span>
                        </div>

                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => {
                                setSelectedFile(null);
                                const fileInput = document.getElementById(
                                    "chat-file-input"
                                );
                                if (fileInput) fileInput.value = "";
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                )}

                <form
                    className="chat-composer"
                    onSubmit={handleSendMessage}
                >
                    <label
                        className="attachment-button"
                        htmlFor="chat-file-input"
                        title="Attach image or PDF"
                    >
                        +
                    </label>

                    <input
                        id="chat-file-input"
                        className="hidden-file-input"
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                        onChange={handleFileSelect}
                        disabled={uploading}
                    />

                    <input
                        className="message-input"
                        type="text"
                        placeholder="Write your message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                    />

                    {selectedFile ? (
                        <button
                            className="send-button"
                            type="button"
                            disabled={uploading}
                            onClick={handleSendAttachment}
                        >
                            {uploading ? "Uploading..." : "Upload"}
                        </button>
                    ) : (
                        <button
                            className="send-button"
                            type="submit"
                            disabled={!newMessage.trim()}
                        >
                            Send
                        </button>
                    )}
                </form>

                <p className="composer-hint">
                    Images and PDF files · Maximum size 10MB
                </p>
            </div>
        </div>
    );
}

export default Chat;
