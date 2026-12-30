import { Server } from "socket.io";
let io: Server;
export function setSocket(server: Server) {
  io = server;
}
export function forceLogout(userId: string, reason: string) {
  io?.to(`user:${userId}`).emit("session:revoked", { reason });
}
