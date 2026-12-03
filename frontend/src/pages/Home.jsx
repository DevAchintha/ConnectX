
import { useEffect, useState } from "react";
import { useSocket } from "../contex/SocketContext";
import Chat from "./Chat";

function Home() {
    const { onlineUsers } = useSocket();
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const token = localStorage.getItem("token");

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
    }, []);

    const onlineCount = users.filter(user =>
        onlineUsers.includes(user._id)
    ).length;

    return (
        <div>
            <h1>ConnectX</h1>

            <h2>Users</h2>

            <p>Online Users Count: {onlineCount}</p>

            <div>
                {users.map(user => {
                    const isOnline = onlineUsers.includes(user._id);

                    return (
                        <div key={user._id}>
                            <button
                                onClick={() => setSelectedUser(user)}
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
                                        {user.username.charAt(0).toUpperCase()}
                                    </span>
                                )}

                                <strong> {user.username} </strong>

                                <span>
                                    {isOnline ? "🟢 Online" : "⚫ Offline"}
                                </span>

                                <span> - Chat</span>
                            </button>
                        </div>
                    );
                })}
            </div>

            {selectedUser && (
                <Chat selectedUser={selectedUser} />
            )}
        </div>
    );
}

export default Home;

