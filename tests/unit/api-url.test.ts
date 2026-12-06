import { describe, expect, it } from "vitest";
import { normalizeApiUrl } from "@/lib/server/backend";

describe("normalizeApiUrl", () => {
  it("adds the /api/v1 prefix the backend serves every route under", () => {
    expect(normalizeApiUrl("https://sb.example.run")).toBe("https://sb.example.run/api/v1");
    expect(normalizeApiUrl("https://sb.example.run/")).toBe("https://sb.example.run/api/v1");
    expect(normalizeApiUrl("  https://sb.example.run//  ")).toBe("https://sb.example.run/api/v1");
  });

  it("leaves a base that already carries a version prefix alone", () => {
    expect(normalizeApiUrl("https://sb.example.run/api/v1")).toBe("https://sb.example.run/api/v1");
    expect(normalizeApiUrl("https://sb.example.run/api/v1/")).toBe("https://sb.example.run/api/v1");
    expect(normalizeApiUrl("https://sb.example.run/api/v2")).toBe("https://sb.example.run/api/v2");
  });

  it("keeps an empty value empty so the missing-config error still fires", () => {
    expect(normalizeApiUrl("")).toBe("");
    expect(normalizeApiUrl("   ")).toBe("");
  });
});
