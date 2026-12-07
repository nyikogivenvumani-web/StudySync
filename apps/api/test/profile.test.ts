import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

const auth = { Authorization: "Bearer test" };

describe("profile modules", () => {
  it("requires auth", async () => {
    const res = await request(createApp()).get("/api/profile/modules");
    expect(res.status).toBe(401);
  });

  it("saves and reads back active modules", async () => {
    const app = createApp();
    const put = await request(app)
      .put("/api/profile/modules")
      .set(auth)
      .send({ module_codes: ["MAT2611", "COS1511"] });
    expect(put.status).toBe(200);
    const get = await request(app).get("/api/profile/modules").set(auth);
    expect(get.body.module_codes).toEqual(["MAT2611", "COS1511"]);
  });

  it("rejects bad input", async () => {
    const res = await request(createApp())
      .put("/api/profile/modules")
      .set(auth)
      .send({ module_codes: "MAT2611" });
    expect(res.status).toBe(400);
  });

  it("updates institution type", async () => {
    const res = await request(createApp())
      .put("/api/profile")
      .set(auth)
      .send({ institution_type: "College" });
    expect(res.status).toBe(200);
  });
});
