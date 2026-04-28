// @ts-nocheck
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { db } from "../db";
import { sources, sourceRanges, smsRanges } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import multer from "multer";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const createSourceSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  counterIncrement: z.coerce.number().int().min(1).default(2),
  counterBase: z.coerce.number().int().min(0).default(0),
  isCounterActive: z.string().optional(),
});

const updateSourceSchema = createSourceSchema.partial();

const rangesSchema = z.object({
  ranges: z.array(z.object({
    rangeId: z.string(),
    isActive: z.boolean().default(true),
    deliveryPercentage: z.string().default("100"),
  })),
});

export function registerSourceRoutes(router: Router) {
  router.get("/sources", requireAuth, async (_req, res) => {
    const allSources = await db.select().from(sources).orderBy(desc(sources.createdAt));
    const result = await Promise.all(allSources.map(async (src) => {
      const ranges = await db
        .select({
          id: sourceRanges.id,
          sourceId: sourceRanges.sourceId,
          rangeId: sourceRanges.rangeId,
          isActive: sourceRanges.isActive,
          deliveryPercentage: sourceRanges.deliveryPercentage,
          rangeName: smsRanges.name,
          rangePrefix: smsRanges.prefix,
          rangePayout: smsRanges.payout,
        })
        .from(sourceRanges)
        .leftJoin(smsRanges, eq(sourceRanges.rangeId, smsRanges.id))
        .where(eq(sourceRanges.sourceId, src.id));
      return { ...src, ranges };
    }));
    return res.json(result);
  });

  router.post("/admin/sources", requireAdmin, upload.single("image"), async (req, res) => {
    const data = createSourceSchema.parse(req.body);
    const imageData = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : null;
    const [created] = await db.insert(sources).values({
      name: data.name,
      description: data.description || "",
      counterIncrement: data.counterIncrement,
      counterBase: data.counterBase,
      isCounterActive: data.isCounterActive !== "false",
      image: imageData,
    }).returning();
    return res.json(created);
  });

  router.patch("/admin/sources/:id/counter-toggle", requireAdmin, async (req, res) => {
    const { isCounterActive } = z.object({ isCounterActive: z.boolean() }).parse(req.body);
    const [updated] = await db.update(sources)
      .set({ isCounterActive })
      .where(eq(sources.id, req.params.id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Source not found" });
    return res.json(updated);
  });

  router.patch("/admin/sources/:id", requireAdmin, upload.single("image"), async (req, res) => {
    const data = updateSourceSchema.parse(req.body);
    const updateData: Record<string, unknown> = {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.counterIncrement !== undefined && { counterIncrement: data.counterIncrement }),
      ...(data.counterBase !== undefined && { counterBase: data.counterBase }),
      ...(data.isCounterActive !== undefined && { isCounterActive: data.isCounterActive !== "false" }),
    };
    if (req.file) {
      updateData.image = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
    }
    const [updated] = await db.update(sources).set(updateData).where(eq(sources.id, req.params.id)).returning();
    if (!updated) return res.status(404).json({ message: "Source not found" });
    return res.json(updated);
  });

  router.delete("/admin/sources/:id", requireAdmin, async (req, res) => {
    await db.delete(sources).where(eq(sources.id, req.params.id));
    return res.json({ success: true });
  });

  router.put("/admin/sources/:id/ranges", requireAdmin, async (req, res) => {
    const { ranges: rangeList } = rangesSchema.parse(req.body);
    await db.delete(sourceRanges).where(eq(sourceRanges.sourceId, req.params.id));
    if (rangeList.length > 0) {
      await db.insert(sourceRanges).values(
        rangeList.map(r => ({
          sourceId: req.params.id,
          rangeId: r.rangeId,
          isActive: r.isActive,
          deliveryPercentage: r.deliveryPercentage,
        }))
      );
    }
    return res.json({ success: true });
  });
}
