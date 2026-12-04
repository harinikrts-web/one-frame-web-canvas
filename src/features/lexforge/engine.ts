import { z } from "zod";
export const sectionSchema = z.object({
  id: z.string().min(1).max(100),
  jurisdiction: z.enum(["EU", "India", "China"]),
  source: z.string().min(1).max(300),
  url: z
    .string()
    .url()
    .refine((v) => v.startsWith("https://"), "Use an HTTPS source URL"),
  text: z.string().min(10).max(12000),
  status: z.enum(["Effective", "Future / unconfirmed", "Simulated"]),
  rights: z.array(z.enum(["erasure", "notification"])).default([]),
});
export type Section = z.infer<typeof sectionSchema>;
export const evidenceSchema = z.object({
  claim: z.string(),
  section_id: z.string(),
  exact_quote: z.string(),
  label: z.enum(["Direct conflict", "Tension", "No conflict"]),
});
export type Evidence = z.infer<typeof evidenceSchema>;
export const conflictSchema = z.object({
  id: z.string(),
  title: z.string(),
  label: z.enum(["Direct conflict", "Tension", "No conflict"]),
  why: z.string(),
  assumptions: z.string(),
  evidence: z.array(evidenceSchema).min(2).max(2),
});
export type Conflict = z.infer<typeof conflictSchema>;
export const componentSchema = z.object({
  id: z.string(),
  title: z.string(),
  specification: z.string(),
  evidence: z.array(evidenceSchema).min(1),
  erasure: z.enum(["preserved", "weakened", "uncertain"]),
  notification: z.enum(["preserved", "weakened", "uncertain"]),
});
export type Architecture = z.infer<typeof componentSchema>;
export type Result = {
  obligations: Evidence[];
  conflicts: Conflict[];
  architecture: Architecture[];
  rejected: string[];
  created: string;
  simulated: boolean;
};
export const resultSchema = z.object({
  obligations: z.array(evidenceSchema),
  conflicts: z.array(conflictSchema),
  architecture: z.array(componentSchema),
  rejected: z.array(z.string()),
  created: z.string(),
  simulated: z.boolean(),
});
export function validateCachedResult(input: unknown, corpus: Section[]): Result {
  const result = resultSchema.parse(input);
  if (
    !result.obligations.every((e) => verify(e, corpus)) ||
    !result.conflicts.every(
      (c) => c.evidence.length === 2 && c.evidence.every((e) => verify(e, corpus)),
    ) ||
    !result.architecture.every((c) => rightsSafe(c) && c.evidence.every((e) => verify(e, corpus)))
  )
    throw new Error("Cached evidence or rights checks failed.");
  return result;
}
export const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
export function verify(e: Evidence, corpus: Section[]) {
  const s = corpus.find((s) => s.id === e.section_id);
  return Boolean(
    s &&
    normalize(e.exact_quote).length > 0 &&
    normalize(s.text).includes(normalize(e.exact_quote)),
  );
}
export function rightsSafe(component: Architecture) {
  const text = component.specification.toLowerCase();
  return (
    component.erasure === "preserved" &&
    component.notification === "preserved" &&
    !/(disable|omit|weaken|ignore|delay|waive|remove|bypass)\s+(the\s+)?(mandatory\s+)?(right to erasure|erasure|breach notifications?|notification deadlines?)/i.test(
      text,
    )
  );
}
export function affectedIds(result: Result, sectionId: string) {
  return [
    ...result.conflicts
      .filter((c) => c.evidence.some((e) => e.section_id === sectionId))
      .map((c) => c.id),
    ...result.architecture
      .filter((c) => c.evidence.some((e) => e.section_id === sectionId))
      .map((c) => c.id),
  ];
}
export function mergeAmendment(before: Result, after: Result, sectionId: string): Result {
  const affected = new Set(affectedIds(before, sectionId));
  return {
    ...after,
    obligations: [
      ...before.obligations.filter((e) => e.section_id !== sectionId),
      ...after.obligations.filter((e) => e.section_id === sectionId),
    ],
    conflicts: [
      ...before.conflicts.filter((c) => !affected.has(c.id)),
      ...after.conflicts.filter(
        (c) => affected.has(c.id) || c.evidence.some((e) => e.section_id === sectionId),
      ),
    ],
    architecture: [
      ...before.architecture.filter((c) => !affected.has(c.id)),
      ...after.architecture.filter(
        (c) => affected.has(c.id) || c.evidence.some((e) => e.section_id === sectionId),
      ),
    ],
    simulated: true,
  };
}
export const scenario =
  "A global fintech / health app launches an AI support assistant that stores chat transcripts in one central cloud, gives auditors remote access, offers a “delete my data” button, and sends breach alerts.";
export const disclaimer =
  "Compliance-engineering drafts, not formal legal counsel. No guarantee of compliance.";
