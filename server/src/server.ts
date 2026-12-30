import "dotenv/config";
import http from "http";
import { Server } from "socket.io";
import app from "./app";
import { setSocket } from "./services/socket";
import { prisma } from "./config/prisma";
import { corsOrigin } from "./config/cors";
const port = Number(process.env.PORT ?? 4000);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
  throw new Error("JWT_SECRET must contain at least 32 characters");
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
  },
});
setSocket(io);
io.on("connection", (socket) => {
  const userId =
    typeof socket.handshake.auth.userId === "string"
      ? socket.handshake.auth.userId
      : "";
  const token =
    typeof socket.handshake.auth.token === "string"
      ? socket.handshake.auth.token
      : "";
  if (userId && token) {
    import("jsonwebtoken").then(({ default: jwt }) => {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
          sub: string;
          jti: string;
        };
        if (decoded.sub === userId) socket.join(`user:${userId}`);
        else socket.disconnect(true);
      } catch {
        socket.disconnect(true);
      }
    });
  } else socket.disconnect(true);
});
server.listen(port, () =>
  console.log(`API running at http://localhost:${port}`),
);
const shutdown = async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
