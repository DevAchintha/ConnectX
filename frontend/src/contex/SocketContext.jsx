
import { createContext, useContext, useEffect } from "react";
import { socket } from "../socket";

const SocketContext = createContext(null);

export const SocketProvider = ({ children, user }) => {

    useEffect(() => {
        if (user?._id) {
            socket.connect();

            socket.emit("addUser", user._id);
        }

        return () => {
            socket.disconnect();
        };
    }, [user]);

    return (
        <SocketContext.Provider value={{ socket }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => useContext(SocketContext);
