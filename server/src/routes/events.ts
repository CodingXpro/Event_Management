
import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { authenticate, requireAdmin } from "../middleware/auth";
import { asyncHandler, HttpError } from "../utils/http";

const router = Router();

// Event validation schema
const eventSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(10000),
  categoryId: z.string().uuid(),
  publishAt: z.string().datetime({ offset: true }),
  timezone: z.string().min(1).max(80),
  photos: z
    .array(
      z.object({
        url: z.string().url().max(2048),
        altText: z.string().max(200).optional(),
      }),
    )
    .max(10)
    .default([]),
});

// Validate IANA timezone
function validTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

// Validate route parameter
function getEventId(value: string | string[] | undefined): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "Invalid event ID");
  }

  return value;
}

// PUBLIC EVENTS
router.get(
  "/public",
  asyncHandler(async (req, res) => {
    const timezone =
      typeof req.query.timezone === "string"
        ? req.query.timezone
        : "UTC";

    if (!validTimezone(timezone)) {
      throw new HttpError(400, "Invalid timezone");
    }

    const now = new Date();

    const events = await prisma.event.findMany({
      where: {
        deletedAt: null,
        publishAt: { lte: now },
      },
      orderBy: { publishAt: "desc" },
      include: {
        category: true,
        media: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    res.json({
      timezone,
      events: events.map((event) => ({
        ...event,
        publishAt: event.publishAt.toISOString(),
        publishAtLocal: new Intl.DateTimeFormat("en-GB", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: timezone,
        }).format(event.publishAt),
      })),
    });
  }),
);

// Authentication required for remaining routes
router.use(authenticate);

// CREATE EVENT
router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = eventSchema.parse(req.body);

    if (!validTimezone(input.timezone)) {
      throw new HttpError(
        400,
        "Invalid IANA timezone, e.g. Asia/Kolkata",
      );
    }

    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
    });

    if (!category) {
      throw new HttpError(400, "Category not found");
    }

    const event = await prisma.event.create({
      data: {
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        createdById: req.auth!.userId,
        publishAt: new Date(input.publishAt),
        timezone: input.timezone,
        media: {
          create: input.photos.map((photo, index) => ({
            url: photo.url,
            altText: photo.altText,
            sortOrder: index,
          })),
        },
      },
      include: {
        category: true,
        createdBy: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
        media: true,
      },
    });

    res.status(201).json({ event });
  }),
);

// ADMIN EVENT LIST
router.get(
  "/admin",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = z
      .enum(["ALL", "PUBLISHED", "SCHEDULED"])
      .default("ALL")
      .parse(req.query.status ?? "ALL");

    const now = new Date();

    const where: Prisma.EventWhereInput = {
      deletedAt: null,
    };

    if (status === "PUBLISHED") {
      where.publishAt = { lte: now };
    }

    if (status === "SCHEDULED") {
      where.publishAt = { gt: now };
    }

    const events = await prisma.event.findMany({
      where,
      orderBy: { publishAt: "desc" },
      include: {
        category: true,
        createdBy: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
        media: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    res.json({
      events: events.map((event) => ({
        ...event,
        status:
          event.publishAt <= now ? "PUBLISHED" : "SCHEDULED",
      })),
    });
  }),
);

// DELETE EVENT (SOFT / PERMANENT)
router.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const eventId = getEventId(req.params.id);

    const mode = z
      .enum(["soft", "permanent"])
      .default("soft")
      .parse(req.query.mode ?? "soft");

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, deletedAt: true },
    });

    if (!event || (mode === "soft" && event.deletedAt !== null)) {
      throw new HttpError(404, "Event not found");
    }

    if (mode === "permanent") {
      await prisma.event.delete({
        where: { id: eventId },
      });
    } else {
      await prisma.event.update({
        where: { id: eventId },
        data: { deletedAt: new Date() },
      });
    }

    res.json({
      message:
        mode === "soft"
          ? "Event moved to trash"
          : "Event permanently deleted",
      mode,
    });
  }),
);

// TRASHED EVENTS
router.get(
  "/admin/trash",
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const events = await prisma.event.findMany({
      where: {
        deletedAt: { not: null },
      },
      orderBy: { deletedAt: "desc" },
      include: {
        category: true,
        createdBy: {
          select: {
            username: true,
            name: true,
          },
        },
        media: true,
      },
    });

    res.json({ events });
  }),
);

// RESTORE EVENT
router.patch(
  "/:id/restore",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const eventId = getEventId(req.params.id);

    const event = await prisma.event.findFirst({
      where: {
        id: eventId,
        deletedAt: { not: null },
      },
    });

    if (!event) {
      throw new HttpError(404, "Trashed event not found");
    }

    const restoredEvent = await prisma.event.update({
      where: { id: eventId },
      data: { deletedAt: null },
    });

    res.json({
      message: "Event restored successfully",
      event: restoredEvent,
    });
  }),
);

export default router;
