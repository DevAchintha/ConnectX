
const { Server } = require("socket.io");

const onlineUsers = new Map();

const initializeSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "http://localhost:5173",
            methods: ["GET", "POST"]
        }
    });

    io.on("connection", (socket) => {
        console.log("User connected:", socket.id);

        // Register online user
        
// Register online user
socket.on("addUser", (userId) => {
    onlineUsers.set(userId, socket.id);

    // Join a private room using the user's ID
    socket.join(userId);

    io.emit("getOnlineUsers", Array.from(onlineUsers.keys()));

    console.log("Online user:", userId);
});


        // Handle user disconnect
        socket.on("disconnect", () => {
            for (const [userId, socketId] of onlineUsers.entries()) {
                if (socketId === socket.id) {
                    onlineUsers.delete(userId);
                    break;
                }
            }

            io.emit("getOnlineUsers", Array.from(onlineUsers.keys()));

            console.log("User disconnected:", socket.id);
        });
    });

    return io;
};

module.exports = initializeSocket;
