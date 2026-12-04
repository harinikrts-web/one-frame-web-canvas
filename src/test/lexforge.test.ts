import { describe, it, expect } from "vitest";
import {
  verify,
  rightsSafe,
  mergeAmendment,
  validateCachedResult,
  type Section,
  type Evidence,
  type Architecture,
  type Result,
} from "@/features/lexforge/engine";
const corpus: Section[] = [
  {
    id: "test",
    jurisdiction: "EU",
    source: "Test fixture, not statute",
    url: "https://example.com/test",
    text: "Preserve\n all rights.",
    status: "Simulated",
    rights: ["erasure"],
  },
];
const evidence: Evidence = {
  claim: "Test only",
  section_id: "test",
  exact_quote: "Preserve all rights.",
  label: "Tension",
};
const component: Architecture = {
  id: "audit",
  title: "Test",
  specification: "Preserve statutory rights.",
  evidence: [evidence],
  erasure: "preserved",
  notification: "preserved",
};
describe("LexForge evidence rules", () => {
  it("accepts verbatim quotes after whitespace normalization", () =>
    expect(verify(evidence, corpus)).toBe(true));
  it("rejects fabricated quotation", () =>
    expect(verify({ ...evidence, exact_quote: "Invented duty" }, corpus)).toBe(false));
  it("rejects nonexistent section IDs", () =>
    expect(verify({ ...evidence, section_id: "missing" }, corpus)).toBe(false));
  it("rejects empty quotes", () =>
    expect(verify({ ...evidence, exact_quote: " " }, corpus)).toBe(false));
  it("rejects weakened erasure rights", () =>
    expect(rightsSafe({ ...component, erasure: "weakened" })).toBe(false));
  it("rejects weakened notification windows", () =>
    expect(rightsSafe({ ...component, notification: "weakened" })).toBe(false));
  it("rejects text proposing omitted mandatory erasure", () =>
    expect(rightsSafe({ ...component, specification: "Omit mandatory erasure." })).toBe(false));
  it("rejects cached conflict rows without two verified quotes", () => {
    const result = {
      obligations: [],
      conflicts: [
        {
          id: "pair",
          title: "Test",
          why: "Test",
          assumptions: "Test",
          label: "Tension",
          evidence: [evidence],
        },
      ],
      architecture: [],
      rejected: [],
      created: "test",
      simulated: true,
    };
    expect(() => validateCachedResult(result, corpus)).toThrow();
  });
  it("rejects cached conflicts with a fabricated second quote", () => {
    const result = {
      obligations: [],
      conflicts: [
        {
          id: "pair",
          title: "Test",
          why: "Test",
          assumptions: "Test",
          label: "Tension",
          evidence: [evidence, { ...evidence, exact_quote: "Fabricated" }],
        },
      ],
      architecture: [],
      rejected: [],
      created: "test",
      simulated: true,
    };
    expect(() => validateCachedResult(result, corpus)).toThrow();
  });
  it("leaves unrelated components unchanged after an amendment", () => {
    const before: Result = {
      obligations: [],
      conflicts: [],
      architecture: [component],
      rejected: [],
      created: "before",
      simulated: false,
    };
    const after: Result = { ...before, architecture: [], created: "after" };
    expect(mergeAmendment(before, after, "different-section").architecture).toEqual([component]);
  });
});
