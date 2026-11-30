import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("GET /health", () => {
  it("reports that the API is ready", async () => {
    const response = await request(createApp()).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("CORS", () => {
  it("allows every origin listed in WEB_ORIGIN, ignoring trailing slashes", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../src/app.js");
    process.env.WEB_ORIGIN = "https://a.vercel.app/, https://b.vercel.app";
    const app = createApp();
    const res = await request(app).get("/health").set("Origin", "https://a.vercel.app");
    expect(res.headers["access-control-allow-origin"]).toBe("https://a.vercel.app");
    delete process.env.WEB_ORIGIN;
  });
});

describe("production without Supabase", () => {
  it("returns 503 instead of sample data", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../src/app.js");
    process.env.REQUIRE_SUPABASE = "true";
    const res = await request(createApp()).get("/api/modules");
    delete process.env.REQUIRE_SUPABASE;
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/Supabase/);
  });

  it("health reports whether Supabase is configured", async () => {
    const { default: request } = await import("supertest");
    const { createApp } = await import("../src/app.js");
    const res = await request(createApp()).get("/health");
    expect(res.body).toHaveProperty("supabase");
  });
});
