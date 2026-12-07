import { describe, expect, it } from "vitest";
import { QUESTIONS_PAGE_LIMIT, needsEnrollmentDestination, questionsQuery } from "@/lib/queries";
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

describe("needsEnrollmentDestination", () => {
  it("requires a target period and class for promotions, repetitions and continuations", () => {
    expect(needsEnrollmentDestination("promoted")).toBe(true);
    expect(needsEnrollmentDestination("repeated")).toBe(true);
    expect(needsEnrollmentDestination("continued")).toBe(true);
  });

  it("sends no destination when a student graduates or withdraws", () => {
    expect(needsEnrollmentDestination("graduated")).toBe(false);
    expect(needsEnrollmentDestination("withdrawn")).toBe(false);
  });
});

describe("questionsQuery", () => {
  it("never asks for more questions than the backend accepts", () => {
    const params = new URL(`http://x/${questionsQuery("group-1")}`).searchParams;
    expect(Number(params.get("limit"))).toBeLessThanOrEqual(50);
    expect(Number(params.get("limit"))).toBe(QUESTIONS_PAGE_LIMIT);
  });

  it("carries the group and only adds a real status filter", () => {
    const all = new URL(`http://x/${questionsQuery("group-1", "all")}`).searchParams;
    expect(all.get("group_id")).toBe("group-1");
    expect(all.has("status")).toBe(false);

    const draft = new URL(`http://x/${questionsQuery("group-1", "draft")}`).searchParams;
    expect(draft.get("status")).toBe("draft");
  });
});
