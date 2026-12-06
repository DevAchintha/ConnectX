
import { createContext, useContext, useEffect, useState } from "react";
import { socket } from "../socket";

const SocketContext = createContext(null);

export const SocketProvider = ({ children, user }) => {
    const [onlineUsers, setOnlineUsers] = useState([]);

    useEffect(() => {
        if (!user?.id) return;

        const handleOnlineUsers = (users) => {
            setOnlineUsers(users);
        };

        socket.on("getOnlineUsers", handleOnlineUsers);

        socket.connect();

        socket.on("connect", () => {
            socket.emit("addUser", user.id);
        });

        return () => {
            socket.off("getOnlineUsers", handleOnlineUsers);
            socket.off("connect");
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
