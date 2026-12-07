import { describe, expect, it } from "vitest";
import { countLabel } from "./plural.js";

describe("countLabel", () => {
  it("uses the singular for exactly one", () => {
    expect(countLabel(1, "room")).toBe("1 room");
  });

  it("uses the plural for zero and for more than one", () => {
    expect(countLabel(0, "room")).toBe("0 rooms");
    expect(countLabel(3, "post")).toBe("3 posts");
  });

  it("accepts an irregular plural", () => {
    expect(countLabel(2, "reply", "replies")).toBe("2 replies");
  });
});
