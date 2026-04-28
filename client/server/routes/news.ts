import { Router } from "express";
import { storage } from "../storage";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { insertNewsSchema } from "@shared/schema";

export function registerNewsRoutes(router: Router) {
  router.get("/news", requireAuth, async (req, res) => {
    const { type } = req.query;
    const newsItems = type
      ? await storage.getNewsByType(type as string)
      : await storage.getNews();
    return res.json(newsItems);
  });

  router.get("/news/:id", requireAuth, async (req, res) => {
    const newsItem = await storage.getNewsItem(req.params.id as string);
    if (!newsItem) return res.status(404).json({ message: "News not found" });
    return res.json(newsItem);
  });

  router.post("/news", requireAdmin, async (req, res) => {
    const data = insertNewsSchema.parse(req.body);
    if (!data.createdBy) data.createdBy = req.session.userId!;
    const newsItem = await storage.createNews(data);
    return res.json(newsItem);
  });

  router.put("/news/:id", requireAdmin, async (req, res) => {
    const data = insertNewsSchema.partial().parse(req.body);
    const newsItem = await storage.updateNews(req.params.id as string, data);
    return res.json(newsItem);
  });

  router.patch("/news/:id/toggle", requireAdmin, async (req, res) => {
    const { isActive } = req.body;
    const newsItem = await storage.toggleNewsActive(req.params.id as string, isActive);
    return res.json(newsItem);
  });

  router.delete("/news/:id", requireAdmin, async (req, res) => {
    await storage.deleteNews(req.params.id as string);
    return res.json({ success: true });
  });
}
