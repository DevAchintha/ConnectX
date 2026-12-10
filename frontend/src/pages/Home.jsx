import { useCallback, useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";
import Chat from "./Chat";

function Home() {
    const { onlineUsers, socket } = useSocket();

    const [users, setUsers] = useState([]);
    const [conversations, setConversations] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);

    const token = localStorage.getItem("token");
    const currentUser = JSON.parse(localStorage.getItem("user"));

    // Fetch all users
    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await fetch(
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

    // Fetch recent conversations
    const fetchConversations = useCallback(async () => {
        try {
            const response = await fetch(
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

    // Refresh conversations when messages arrive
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

    // Open chat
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

    const onlineCount = users.filter((user) =>
        onlineUsers.includes(user._id)
    ).length;

    // Format message timestamp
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

    return (
        <div>
            <h1>ConnectX</h1>

            <h2>Online Users Count: {onlineCount}</h2>

            {/* Recent Conversations */}
            <section>
                <h2>Recent Conversations</h2>

                {conversations.length === 0 ? (
                    <p>No recent conversations yet.</p>
                ) : (
                    conversations.map((conversation) => {
                        const user = conversation.user;
                        const lastMessage = conversation.lastMessage;

                        const isOnline = onlineUsers.includes(user._id);

                        const isOwnMessage =
                            String(lastMessage.sender) ===
                            String(currentUser?.id);

                        return (
                            <div key={user._id}>
                                <button
                                    type="button"
                                    onClick={() => handleSelectUser(user)}
                                >
                                    {user.profilePicture ? (
                                        <img
                                            src={user.profilePicture}
                                            alt={user.username}
                                            width="40"
                                            height="40"
                                            style={{
                                                borderRadius: "50%",
                                                objectFit: "cover"
                                            }}
                                        />
                                    ) : (
                                        <span>
                                            {user.username
                                                .charAt(0)
                                                .toUpperCase()}
                                        </span>
                                    )}

                                    <strong>{user.username}</strong>

                                    <span>
                                        {isOnline ? " 🟢 Online" : " ⚫ Offline"}
                                    </span>

                                    <p>
                                        {isOwnMessage ? "You: " : ""}
                                        {lastMessage.message}
                                    </p>

                                    <span>
                                        {formatTime(lastMessage.createdAt)}
                                    </span>

                                    {conversation.unreadCount > 0 && (
                                        <span>
                                            {" "}
                                            {conversation.unreadCount}
                                        </span>
                                    )}
                                </button>
                            </div>
                        );
                    })
                )}
            </section>

            {/* All Users */}
            <section>
                <h2>Users</h2>

                {users.map((user) => {
                    const isOnline = onlineUsers.includes(user._id);

                    return (
                        <div key={user._id}>
                            <button
                                type="button"
                                onClick={() => handleSelectUser(user)}
                            >
                                {user.profilePicture ? (
                                    <img
                                        src={user.profilePicture}
                                        alt={user.username}
                                        width="40"
                                        height="40"
                                        style={{
                                            borderRadius: "50%",
                                            objectFit: "cover"
                                        }}
                                    />
                                ) : (
                                    <span>
                                        {user.username
                                            .charAt(0)
                                            .toUpperCase()}
                                    </span>
                                )}

                                <strong>{user.username}</strong>

                                <span>
                                    {isOnline ? " 🟢 Online" : " ⚫ Offline"}
                                </span>

                                <span> - Chat</span>
                            </button>
                        </div>
                    );
                })}
            </section>

            {selectedUser && (
                <Chat selectedUser={selectedUser} />
            )}
        </div>
    );
}

export default Home;