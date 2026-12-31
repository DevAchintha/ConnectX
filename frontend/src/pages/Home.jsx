
import { useCallback, useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";
import { apiRequest } from "../services/api";
import Chat from "./Chat";

const API_BASE_URL = "http://localhost:5000";

const getProfileImageUrl = (imagePath) => {
    if (!imagePath) return "";
    if (imagePath.startsWith("http")) return imagePath;
    return `${API_BASE_URL}${imagePath}`;
};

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
    const [profileForm, setProfileForm] = useState({
        username: "",
        bio: "",
        profilePicture: "",
    });

    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreview, setImagePreview] = useState("");
    const [uploadLoading, setUploadLoading] = useState(false);

    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState("");
    const [profileSuccess, setProfileSuccess] = useState("");

    const token = localStorage.getItem("token");

    const handleLogout = () => {
        onLogout();
    };

    // Fetch current user profile
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await apiRequest(
                    `${API_BASE_URL}/api/auth/profile`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to fetch profile");
                }

                const updatedUser = {
                    ...data.user,
                    id: data.user._id || data.user.id,
                };

                setCurrentUser(updatedUser);
                localStorage.setItem("user", JSON.stringify(updatedUser));
            } catch (error) {
                console.error("Error fetching profile:", error);
            }
        };

        if (token) {
            fetchProfile();
        }
    }, [token]);

    // Open profile editor
    const handleOpenProfile = () => {
        setProfileForm({
            username: currentUser?.username || "",
            bio: currentUser?.bio || "",
            profilePicture: currentUser?.profilePicture || "",
        });

        setSelectedImage(null);
        setImagePreview(
            getProfileImageUrl(currentUser?.profilePicture)
        );

        setProfileError("");
        setProfileSuccess("");
        setShowProfile(true);
    };

    // Handle profile form changes
    const handleProfileChange = (event) => {
        const { name, value } = event.target;

        setProfileForm((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (name === "profilePicture") {
            setSelectedImage(null);
            setImagePreview(value);
        }
    };

    // Handle image selection
    const handleImageSelect = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            setProfileError("Only JPEG, PNG and WebP images are allowed.");
            event.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setProfileError("Image size must be less than 5 MB.");
            event.target.value = "";
            return;
        }

        setProfileError("");
        setProfileSuccess("");
        setSelectedImage(file);
        setImagePreview(URL.createObjectURL(file));
    };

    // Upload profile picture
    const handleUploadProfilePicture = async () => {
        if (!selectedImage) {
            setProfileError("Please select an image first.");
            return;
        }

        setUploadLoading(true);
        setProfileError("");
        setProfileSuccess("");

        try {
            const formData = new FormData();
            formData.append("profilePicture", selectedImage);

            const response = await apiRequest(
                `${API_BASE_URL}/api/users/profile-picture`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to upload profile picture"
                );
            }

            const updatedUser = {
                ...data.user,
                id: data.user._id || data.user.id,
            };

            setCurrentUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));

            setProfileForm((prev) => ({
                ...prev,
                profilePicture: updatedUser.profilePicture || "",
            }));

            setSelectedImage(null);
            setImagePreview(
                getProfileImageUrl(updatedUser.profilePicture)
            );

            setProfileSuccess("Profile picture uploaded successfully!");

        } catch (error) {
            setProfileError(error.message || "Image upload failed.");
        } finally {
            setUploadLoading(false);
        }
    };

    // Save profile
    const handleSaveProfile = async (event) => {
        event.preventDefault();

        setProfileError("");
        setProfileSuccess("");

        if (!profileForm.username.trim()) {
            setProfileError("Username cannot be empty.");
            return;
        }

        setProfileLoading(true);

        try {
            const response = await apiRequest(
                `${API_BASE_URL}/api/users/profile`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        username: profileForm.username.trim(),
                        bio: profileForm.bio.trim(),
                        profilePicture: profileForm.profilePicture.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to update profile");
            }

            const updatedUser = {
                ...data.user,
                id: data.user._id || data.user.id,
            };

            setCurrentUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));

            setImagePreview(
                getProfileImageUrl(updatedUser.profilePicture)
            );

            setProfileSuccess("Profile updated successfully!");
        } catch (error) {
            setProfileError(error.message || "Something went wrong.");
        } finally {
            setProfileLoading(false);
        }
    };

    // Fetch all users
    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await apiRequest(
                    `${API_BASE_URL}/api/users`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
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
                `${API_BASE_URL}/api/messages/conversations`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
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
                minute: "2-digit",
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
                    src={getProfileImageUrl(user.profilePicture)}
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
                    <button
                        type="button"
                        className="current-user-profile-button"
                        onClick={handleOpenProfile}
                        aria-label="Edit my profile"
                    >
                        <div className="current-user-avatar">
                            {currentUser?.profilePicture ? (
                                <img
                                    src={getProfileImageUrl(currentUser.profilePicture)}
                                    alt={currentUser.username}
                                />
                            ) : (
                                currentUser?.username?.charAt(0).toUpperCase()
                            )}
                        </div>

                        <div className="current-user-info">
                            <strong>{currentUser?.username}</strong>
                            <span>My account · Edit profile</span>
                        </div>
                    </button>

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

            {showProfile && (
                <div
                    className="profile-modal-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowProfile(false);
                        }
                    }}
                >
                    <div
                        className="profile-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="profile-modal-title"
                    >
                        <div className="profile-modal-header">
                            <div>
                                <h2 id="profile-modal-title">My Profile</h2>
                                <p>Manage your ConnectX account</p>
                            </div>

                            <button
                                type="button"
                                className="profile-close-button"
                                onClick={() => setShowProfile(false)}
                                aria-label="Close profile"
                            >
                                ×
                            </button>
                        </div>

                        <form
                            className="profile-form"
                            onSubmit={handleSaveProfile}
                        >
                            <div className="profile-avatar-preview">
                                {imagePreview ? (
                                    <img
                                        src={imagePreview}
                                        alt="Profile preview"
                                        onError={(event) => {
                                            event.currentTarget.style.display = "none";
                                        }}
                                    />
                                ) : (
                                    <span>
                                        {profileForm.username
                                            ?.charAt(0)
                                            .toUpperCase() || "?"}
                                    </span>
                                )}
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-image-file">
                                    Upload profile picture
                                </label>

                                <input
                                    id="profile-image-file"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleImageSelect}
                                    disabled={uploadLoading}
                                />

                                <span className="profile-field-hint">
                                    JPEG, PNG or WebP. Maximum size 5 MB.
                                </span>

                                <button
                                    type="button"
                                    className="profile-save-button"
                                    onClick={handleUploadProfilePicture}
                                    disabled={!selectedImage || uploadLoading}
                                >
                                    {uploadLoading
                                        ? "Uploading..."
                                        : "Upload picture"}
                                </button>
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-username">
                                    Username
                                </label>
                                <input
                                    id="profile-username"
                                    type="text"
                                    name="username"
                                    value={profileForm.username}
                                    onChange={handleProfileChange}
                                    maxLength={30}
                                    required
                                />
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-email">
                                    Email address
                                </label>
                                <input
                                    id="profile-email"
                                    type="email"
                                    value={currentUser?.email || ""}
                                    readOnly
                                />
                                <span className="profile-field-hint">
                                    Email address cannot be changed here.
                                </span>
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-bio">Bio</label>
                                <textarea
                                    id="profile-bio"
                                    name="bio"
                                    value={profileForm.bio}
                                    onChange={handleProfileChange}
                                    rows="3"
                                    maxLength={200}
                                    placeholder="Tell people something about yourself..."
                                />
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-picture">
                                    Profile picture URL
                                </label>
                                <input
                                    id="profile-picture"
                                    type="url"
                                    name="profilePicture"
                                    value={profileForm.profilePicture}
                                    onChange={handleProfileChange}
                                    placeholder="https://example.com/image.jpg"
                                />
                                <span className="profile-field-hint">
                                    You can also paste an image URL.
                                </span>
                            </div>

                            {profileError && (
                                <div className="profile-message error">
                                    {profileError}
                                </div>
                            )}

                            {profileSuccess && (
                                <div className="profile-message success">
                                    {profileSuccess}
                                </div>
                            )}

                            <div className="profile-actions">
                                <button
                                    type="button"
                                    className="profile-cancel-button"
                                    onClick={() => setShowProfile(false)}
                                    disabled={profileLoading || uploadLoading}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="profile-save-button"
                                    disabled={profileLoading || uploadLoading}
                                >
                                    {profileLoading ? "Saving..." : "Save changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Home;
