import express from "express";
import cors from "cors";
import { institutionsRouter, modulesRouter } from "./modules/modules/modulesRouter.js";
import { roomsRouter } from "./modules/rooms/roomsRouter.js";
import { forumRouter } from "./modules/forum/forumRouter.js";
import { profileRouter } from "./modules/profile/profileRouter.js";
import { supabaseAdmin, supabasePublic } from "./config/supabase.js";
import { requireAuth } from "./middleware/auth.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      // WEB_ORIGIN may hold several comma-separated origins (no trailing slash).
      origin: (process.env.WEB_ORIGIN || "http://localhost:5173")
        .split(",")
        .map((o) => o.trim().replace(/\/+$/, ""))
        .filter(Boolean),
      credentials: true,
    })
  );
  app.use(express.json());

  app.get("/health", (_request, response) => {
    response.json({
      status: "ok",
      supabase: Boolean(supabaseAdmin || supabasePublic),
      service_role: Boolean(supabaseAdmin),
    });
  });

  // Never serve built-in sample data in production: fail loudly instead.
  app.use("/api", (_req, res, next) => {
    const mustHaveDb =
      process.env.NODE_ENV === "production" || process.env.REQUIRE_SUPABASE === "true";
    if (mustHaveDb && !(supabaseAdmin || supabasePublic)) {
      res.status(503).json({
        error:
          "API is not connected to Supabase. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.",
      });
      return;
    }
    next();
  });

  // Current user profile (role lookup used by the frontend)
  app.get("/api/profile", requireAuth, (req, res) => {
    res.json({
      id: req.user?.id,
      email: req.user?.email,
      role: req.user?.role ?? "student",
      institution_type: req.user?.institution_type ?? null,
    });
  });

  app.use("/api/profile", profileRouter);
  app.use("/api/institutions", institutionsRouter);
  app.use("/api/modules", modulesRouter);
  app.use("/api/rooms", roomsRouter);
  app.use("/api/modules/:moduleId/forum", forumRouter);

  return app;
}
