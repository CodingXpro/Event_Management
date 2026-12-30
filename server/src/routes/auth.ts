import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { asyncHandler, HttpError } from "../utils/http";
import { authenticate } from "../middleware/auth";
import { forceLogout } from "../services/socket";
const router = Router();
const loginSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(8).max(128),
});
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { username: input.username },
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
      throw new HttpError(401, "Invalid username or password");
    const oldSession = await prisma.session.findUnique({
      where: { userId: user.id },
    });
    if (oldSession) {
      await prisma.session.delete({ where: { userId: user.id } });
      forceLogout(
        user.id,
        "You logged in from another browser. This session has been logged out.",
      );
    }
    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenId,
        expiresAt,
        userAgent: req.get("user-agent")?.slice(0, 500),
      },
    });
    const token = jwt.sign(
      { sub: user.id, role: user.role, jti: tokenId },
      process.env.JWT_SECRET!,
      { expiresIn: "8h" },
    );
    res.json({
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    });
  }),
);
router.post(
  "/logout",
  authenticate,
  asyncHandler(async (req, res) => {
    await prisma.session.deleteMany({
      where: { userId: req.auth!.userId, tokenId: req.auth!.tokenId },
    });
    res.json({ message: "Logged out successfully" });
  }),
);
router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.auth!.userId },
      select: { id: true, username: true, name: true, role: true },
    });
    res.json({ user });
  }),
);
export default router;
