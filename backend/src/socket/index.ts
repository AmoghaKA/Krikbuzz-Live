import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { env } from "../config/env";

export function createSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin,
      methods: ["GET", "POST"],
      credentials: true,
    },
    // Socket.IO uses WebSocket transport with HTTP long-polling fallback by default.
    // Explicitly listing transports keeps WebSocket compatibility clear.
    transports: ["websocket", "polling"],
  });

  io.on("connection", (socket) => {
    console.log(`[socket] client connected: ${socket.id}`);

    socket.on("disconnect", (reason) => {
      console.log(`[socket] client disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
}
