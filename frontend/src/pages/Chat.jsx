
import { useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";

function Chat({ selectedUser }) {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [isTyping, setIsTyping] = useState(false);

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

    // Send message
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
        }
    };

    return (
        <div>
            <h2>{selectedUser.username}</h2>

            <div>
                {loading ? (
                    <p>Loading messages...</p>
                ) : messages.length === 0 ? (
                    <p>No messages yet. Start a conversation!</p>
                ) : (
                    messages.map((msg) => (
                        <p key={msg._id}>
                            <strong>
                                {String(msg.sender) === String(currentUser.id)
                                    ? "You"
                                    : selectedUser.username}
                                :
                            </strong>{" "}

                            {msg.message}{" "}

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

                            {!msg.isDeletedForEveryone && (
                                <>
                                    {" "}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleDeleteForMe(msg._id)
                                        }
                                    >
                                        Delete for Me
                                    </button>
                                </>
                            )}

                            {String(msg.sender) === String(currentUser.id) &&
                                !msg.isDeletedForEveryone && (
                                    <>
                                        {" "}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDeleteForEveryone(msg._id)
                                            }
                                        >
                                            Delete for Everyone
                                        </button>
                                    </>
                                )}
                        </p>
                    ))
                )}
            </div>

            {isTyping && (
                <p>{selectedUser.username} is typing...</p>
            )}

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
