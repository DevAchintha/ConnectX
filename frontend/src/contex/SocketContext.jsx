
import { createContext, useContext, useEffect, useState } from "react";
import { socket } from "../socket";

const SocketContext = createContext(null);

export const SocketProvider = ({ children, user }) => {
    const [onlineUsers, setOnlineUsers] = useState([]);

    useEffect(() => {
        if (!user?.id) {
            socket.disconnect();
            setOnlineUsers([]);
            return;
        }

        const handleOnlineUsers = (users) => {
            setOnlineUsers(users);
        };

        const handleConnect = () => {
            socket.emit("addUser", user.id);
        };

        socket.on("getOnlineUsers", handleOnlineUsers);
        socket.on("connect", handleConnect);

        socket.connect();

        return () => {
            socket.off("getOnlineUsers", handleOnlineUsers);
            socket.off("connect", handleConnect);
            socket.disconnect();
            setOnlineUsers([]);
        };
    }, [user?.id]);

    return (
        <SocketContext.Provider value={{ socket, onlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => useContext(SocketContext);
