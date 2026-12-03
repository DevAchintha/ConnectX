
import { createContext, useContext, useEffect, useState } from "react";
import { socket } from "../socket";

const SocketContext = createContext(null);

export const SocketProvider = ({ children, user }) => {
    const [onlineUsers, setOnlineUsers] = useState([]);

    useEffect(() => {
        if (user?.id) {
            socket.connect();
            socket.emit("addUser", user.id);

            socket.on("getOnlineUsers", (users) => {
                setOnlineUsers(users);
            });
        }

        return () => {
            socket.off("getOnlineUsers");
            socket.disconnect();
        };
    }, [user]);

    return (
        <SocketContext.Provider value={{ socket, onlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => useContext(SocketContext);
