import type http from "node:http";
import { Server } from "socket.io";
import { resolveToken } from "../middleware/auth.middleware";

export interface RealtimeNotifier {
  notify: (...rooms: string[]) => void;
  disconnectUser: (userId: string) => void;
  close: () => void;
}

export const noopRealtime: RealtimeNotifier = {
  notify: () => {},
  disconnectUser: () => {},
  close: () => {},
};

export function createRealtimeServer(
  server: http.Server,
  origins: string[],
): RealtimeNotifier {
  const io = new Server(server, { cors: { origin: origins } });

  io.use(async (socket, next) => {
    try {
      const user = await resolveToken(
        String(socket.handshake.auth.token ?? ""),
      );
      if (user.status === "blocked") {
        next(new Error("Account is blocked"));
        return;
      }
      socket.data.user = user;
      next();
    } catch {
      next(new Error("Sign in to continue"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    socket.join(String(user._id));
    if (user.role === "driver" && user.status === "active") {
      socket.join("drivers");
    }
    if (user.role === "admin") {
      socket.join("admins");
    }
  });

  return {
    notify(...rooms: string[]) {
      for (const room of new Set(["admins", ...rooms.filter(Boolean)])) {
        io.to(room).emit("rides:changed");
      }
    },
    disconnectUser(userId: string) {
      if (userId) {
        io.in(userId).disconnectSockets(true);
      }
    },
    close() {
      io.close();
    },
  };
}
