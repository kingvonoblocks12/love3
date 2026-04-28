import { Request, Response, NextFunction } from "express";
import { z } from "zod";

export function globalErrorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof z.ZodError) {
    return res.status(400).json({ message: err.errors[0].message });
  }
  console.error("Unhandled error:", err);
  return res.status(500).json({ message: err.message || "Internal server error" });
}
