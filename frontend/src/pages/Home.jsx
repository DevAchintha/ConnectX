import { useCallback, useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";
import { apiRequest } from "../services/api";
import Chat from "./Chat";

function Home({ onLogout }) {
    const { onlineUsers, socket } = useSocket();

    const [users, setUsers] = useState([]);
    const [conversations, setConversations] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);

    const [currentUser, setCurrentUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("user")) || null;
        } catch {
            return null;
        }
    });

    const [showProfile, setShowProfile] = useState(false);

    const token = localStorage.getItem("token");

    const handleLogout = () => {
        onLogout();
    };

    // Fetch current user profile
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await apiRequest(
                    "http://localhost:5000/api/auth/profile",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Failed to fetch profile"
                    );
                }

                const updatedUser = {
                    ...data.user,
                    id: data.user._id || data.user.id
                };

                setCurrentUser(updatedUser);

                localStorage.setItem(
                    "user",
                    JSON.stringify(updatedUser)
                );
            } catch (error) {
                console.error("Error fetching profile:", error);
            }
        };

        if (token) {
            fetchProfile();
        }
    }, [token]);

    // Fetch all users
    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await apiRequest(
                    "http://localhost:5000/api/users",
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (response.ok) {
                    setUsers(data.users);
                }
            } catch (error) {
                console.error("Error fetching users:", error);
            }
        };

        fetchUsers();
    }, [token]);

    // Fetch conversations
    const fetchConversations = useCallback(async () => {
        try {
            const response = await apiRequest(
                "http://localhost:5000/api/messages/conversations",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to fetch conversations"
                );
            }

            setConversations(data.data);
        } catch (error) {
            console.error("Error fetching conversations:", error);
        }
    }, [token]);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    // Listen for socket events
    useEffect(() => {
        const handleReceiveMessage = () => {
            fetchConversations();
        };

        const handleMessageStatusUpdate = () => {
            fetchConversations();
        };

        socket.on("receiveMessage", handleReceiveMessage);
        socket.on("messageStatusUpdate", handleMessageStatusUpdate);

        return () => {
            socket.off("receiveMessage", handleReceiveMessage);
            socket.off("messageStatusUpdate", handleMessageStatusUpdate);
        };
    }, [socket, fetchConversations]);

    const handleSelectUser = (user) => {
        setSelectedUser(user);

        setConversations((prev) =>
            prev.map((conversation) =>
                String(conversation.user._id) === String(user._id)
                    ? { ...conversation, unreadCount: 0 }
                    : conversation
            )
        );
    };

    const handleBackToConversations = () => {
        setSelectedUser(null);
    };

    const onlineCount = users.filter((user) =>
        onlineUsers.includes(user._id)
    ).length;

    const formatTime = (date) => {
        if (!date) return "";

        const messageDate = new Date(date);

        if (Number.isNaN(messageDate.getTime())) return "";

        const now = new Date();

        const isToday =
            messageDate.toDateString() === now.toDateString();

        const yesterday = new Date();
        yesterday.setDate(now.getDate() - 1);

        const isYesterday =
            messageDate.toDateString() === yesterday.toDateString();

        if (isToday) {
            return messageDate.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            });
        }

        if (isYesterday) {
            return "Yesterday";
        }

        return messageDate.toLocaleDateString();
    };

    const renderAvatar = (user, size = "normal") => (
        <div className={`user-avatar ${size}`}>
            {user.profilePicture ? (
                <img
                    src={user.profilePicture}
                    alt={user.username}
                />
            ) : (
                <span>
                    {user.username?.charAt(0).toUpperCase()}
                </span>
            )}

            {onlineUsers.includes(user._id) && (
                <span className="avatar-online-dot" />
            )}
        </div>
    );

    return (
        <div className={`app-shell ${selectedUser ? "mobile-chat-open" : ""}`}>
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="brand">
                        <div className="brand-icon">C</div>
                        <span>ConnectX</span>
                    </div>

                    <div className="sidebar-subtitle">
                        Stay connected, always.
                    </div>

                    <div className="online-summary">
                        <span className="online-dot" />
                        <span>{onlineCount} users online</span>
                    </div>
                </div>

                <div className="sidebar-content">
                    <section className="sidebar-section">
                        <div className="section-heading">
                            <h3>Recent conversations</h3>
                            <span>{conversations.length}</span>
                        </div>

                        <div className="conversation-list">
                            {conversations.length === 0 ? (
                                <p className="sidebar-empty">
                                    No conversations yet.
                                </p>
                            ) : (
                                conversations.map((conversation) => {
                                    const user = conversation.user;
                                    const lastMessage = conversation.lastMessage;

                                    const isOnline = onlineUsers.includes(user._id);

                                    const isOwnMessage =
                                        String(lastMessage.sender) ===
                                        String(currentUser?.id);

                                    const isActive =
                                        String(selectedUser?._id) ===
                                        String(user._id);

                                    return (
                                        <button
                                            type="button"
                                            key={user._id}
                                            className={`conversation-item ${
                                                isActive ? "active" : ""
                                            }`}
                                            onClick={() => handleSelectUser(user)}
                                        >
                                            {renderAvatar(user)}

                                            <div className="conversation-info">
                                                <div className="conversation-top">
                                                    <strong>{user.username}</strong>

                                                    <span className="conversation-time">
                                                        {formatTime(lastMessage.createdAt)}
                                                    </span>
                                                </div>

                                                <div className="conversation-bottom">
                                                    <span className="last-message">
                                                        {isOwnMessage ? "You: " : ""}
                                                        {lastMessage.message}
                                                    </span>

                                                    {conversation.unreadCount > 0 && (
                                                        <span className="unread-badge">
                                                            {conversation.unreadCount}
                                                        </span>
                                                    )}
                                                </div>

                                                <span className="conversation-status">
                                                    {isOnline ? "Online" : "Offline"}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </section>

                    <section className="sidebar-section users-section">
                        <div className="section-heading">
                            <h3>All users</h3>
                            <span>{users.length}</span>
                        </div>

                        <div className="user-list">
                            {users.map((user) => {
                                const isActive =
                                    String(selectedUser?._id) ===
                                    String(user._id);

                                return (
                                    <button
                                        type="button"
                                        key={user._id}
                                        className={`user-item ${
                                            isActive ? "active" : ""
                                        }`}
                                        onClick={() => handleSelectUser(user)}
                                    >
                                        {renderAvatar(user, "small")}

                                        <span className="user-item-name">
                                            {user.username}
                                        </span>

                                        <span className="user-item-status">
                                            {onlineUsers.includes(user._id)
                                                ? "Online"
                                                : "Offline"}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </div>

                <div className="sidebar-footer">
                    <div className="current-user-avatar">
                        {currentUser?.username?.charAt(0).toUpperCase()}
                    </div>

                    <div className="current-user-info">
                        <strong>{currentUser?.username}</strong>
                        <span>My account</span>
                    </div>

                    <button
                        type="button"
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>
                </div>
            </aside>

            <main className="main-chat">
                {selectedUser ? (
                    <Chat
                        selectedUser={selectedUser}
                        onBack={handleBackToConversations}
                    />
                ) : (
                    <div className="empty-chat">
                        <div className="empty-chat-icon">
                            <span>✉</span>
                        </div>

                        <h2>Welcome to ConnectX</h2>

                        <p>
                            Select a conversation or choose a user
                            to start chatting.
                        </p>

                        <div className="empty-chat-tip">
                            <span className="online-dot" />
                            {onlineCount} users are online right now
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default Home;