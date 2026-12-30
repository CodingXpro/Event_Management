import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma";
import { HttpError } from "../utils/http";

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; role: "ADMIN" | "USER"; tokenId: string };
    }
  }
}
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer "))
      throw new HttpError(401, "Authentication required");
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET!) as {
      sub: string;
      role: "ADMIN" | "USER";
      jti: string;
    };
    const session = await prisma.session.findUnique({
      where: { tokenId: payload.jti },
    });
    if (
      !session ||
      session.userId !== payload.sub ||
      session.expiresAt <= new Date()
    )
      throw new HttpError(
        401,
        "Session expired or replaced. Please log in again.",
      );
    req.auth = {
      userId: payload.sub,
      role: payload.role,
      tokenId: payload.jti,
    };
    next();
  } catch (error) {
    next(
      error instanceof HttpError
        ? error
        : new HttpError(401, "Invalid or expired token"),
    );
  }
}
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.auth?.role !== "ADMIN")
    return next(new HttpError(403, "Admin access required"));
  next();
}
