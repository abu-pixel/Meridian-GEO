import type {
  ContentOptimizationResult,
  GeoAuditResult,
  LlmsTxtResult,
  PageInspectionResult,
  SchemaGenerationResult,
  SchemaTemplateType,
  VisibilityProbeResult,
} from "../types/geo";

async function postJson<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function inspectUrl(url: string): Promise<PageInspectionResult> {
  return postJson<PageInspectionResult>("/api/geo/inspect-url", { url });
}

export function runGeoAudit(params: {
  url: string;
  targetQuery: string;
  content: string;
  inspectionSummary: PageInspectionResult | null;
}): Promise<GeoAuditResult> {
  return postJson<GeoAuditResult>("/api/geo/audit", params);
}

export function generateSchemaJsonLd(params: {
  schemaTypes: SchemaTemplateType[];
  url: string;
  organizationName: string;
  authorName: string;
  sameAsLinks: string;
  includeSpeakable: boolean;
  content: string;
}): Promise<SchemaGenerationResult> {
  return postJson<SchemaGenerationResult>("/api/geo/generate-schema", params);
}

export function optimizeContentForGeo(params: {
  content: string;
  targetQuery: string;
  tone: string;
}): Promise<ContentOptimizationResult> {
  return postJson<ContentOptimizationResult>("/api/geo/optimize-content", params);
}

export function generateLlmsTxt(params: {
  siteName: string;
  siteOrigin: string;
  siteSummary: string;
  pagesList: string;
}): Promise<LlmsTxtResult> {
  return postJson<LlmsTxtResult>("/api/geo/generate-llms-txt", params);
}

export function probeAiVisibility(params: {
  query: string;
  targetDomain: string;
}): Promise<VisibilityProbeResult> {
  return postJson<VisibilityProbeResult>("/api/geo/probe-visibility", params);
}
