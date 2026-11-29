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
