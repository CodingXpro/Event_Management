import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { authenticate, requireAdmin } from "../middleware/auth";
import { asyncHandler, HttpError } from "../utils/http";
const router = Router();
type CategoryNode = Prisma.CategoryGetPayload<{
  include: { _count: { select: { events: true } } };
}> & { children: CategoryNode[] };

router.use(authenticate);
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { events: true } } },
    });
    const map = new Map<string, CategoryNode>();
    for (const row of rows) {
      map.set(row.id, { ...row, children: [] });
    }

    const roots: CategoryNode[] = [];
    for (const category of map.values()) {
      const parent = category.parentId
        ? map.get(category.parentId)
        : undefined;
      if (parent) parent.children.push(category);
      else roots.push(category);
    }
    res.json({ categories: roots });
  }),
);
router.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        name: z.string().trim().min(2).max(80),
        parentId: z.string().uuid().nullable().optional(),
      })
      .parse(req.body);
    if (
      data.parentId &&
      !(await prisma.category.findUnique({ where: { id: data.parentId } }))
    )
      throw new HttpError(400, "Parent category not found");
    if (
      await prisma.category.findFirst({
        where: { name: data.name, parentId: data.parentId ?? null },
      })
    )
      throw new HttpError(
        409,
        "A category with this name already exists at this level",
      );
    const category = await prisma.category.create({
      data: { name: data.name, parentId: data.parentId ?? null },
    });
    res.status(201).json({ category });
  }),
);
export default router;
