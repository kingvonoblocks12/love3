import { Router } from "express";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";

const announcementImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = "client/public/images/announcements";
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `announcement-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only images allowed"));
  },
});

export function registerAnnouncementRoutes(router: Router) {
  router.get("/announcements", requireAuth, async (_req, res) => {
    try {
      const items = await storage.getActiveAnnouncements();
      return res.json(items);
    } catch {
      res.status(500).json({ message: "Failed to get announcements" });
    }
  });

  router.get("/admin/announcements", requireAdmin, async (_req, res) => {
    try {
      const items = await storage.getAllAnnouncements();
      return res.json(items);
    } catch {
      res.status(500).json({ message: "Failed to get announcements" });
    }
  });

  router.post("/admin/announcements", requireAdmin, announcementImageUpload.single("image") as any, async (req: any, res) => {
    try {
      const schema = z.object({
        title: z.string().min(1),
        body: z.string().optional(),
        isActive: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const imageUrl = req.file ? `/images/announcements/${req.file.filename}` : null;
      const item = await storage.createAnnouncement({
        title: data.title,
        body: data.body || "",
        imageUrl: imageUrl || undefined,
        isActive: data.isActive !== "false",
      });
      return res.json(item);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to create announcement" });
    }
  });

  router.patch("/admin/announcements/:id", requireAdmin, announcementImageUpload.single("image") as any, async (req: any, res) => {
    try {
      const schema = z.object({
        title: z.string().min(1).optional(),
        body: z.string().optional(),
        isActive: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const update: Record<string, unknown> = {};
      if (data.title !== undefined) update.title = data.title;
      if (data.body !== undefined) update.body = data.body;
      if (data.isActive !== undefined) update.isActive = data.isActive !== "false";
      if (req.file) update.imageUrl = `/images/announcements/${req.file.filename}`;
      const item = await storage.updateAnnouncement(req.params.id as string, update);
      return res.json(item);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) return res.status(400).json({ message: error.errors[0].message });
      return res.status(500).json({ message: "Failed to update announcement" });
    }
  });

  router.delete("/admin/announcements/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteAnnouncement(req.params.id as string);
      return res.json({ success: true });
    } catch {
      res.status(500).json({ message: "Failed to delete announcement" });
    }
  });
}
