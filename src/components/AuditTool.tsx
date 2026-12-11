import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Globe,
  Loader2,
  XCircle,
} from "lucide-react";
import type { GeoAuditResult, PageInspectionResult, ToolId } from "../types/geo";
import { inspectUrl, runGeoAudit } from "../lib/api";
import { SAMPLE_PRESETS } from "../lib/presets";

interface AuditToolProps {
  url: string;
  setUrl: (val: string) => void;
  targetQuery: string;
  setTargetQuery: (val: string) => void;
  content: string;
  setContent: (val: string) => void;
  inspection: PageInspectionResult | null;
  setInspection: (val: PageInspectionResult | null) => void;
  audit: GeoAuditResult | null;
  setAudit: (val: GeoAuditResult | null) => void;
  onNavigateTool: (tool: ToolId) => void;
}

export function AuditTool({
  url,
  setUrl,
  targetQuery,
  setTargetQuery,
  content,
  setContent,
  inspection,
  setInspection,
  audit,
  setAudit,
  onNavigateTool,
}: AuditToolProps) {
  const [inputMode, setInputMode] = useState<"url" | "paste">(
    content && !inspection ? "paste" : "url"
  );
  const [isInspecting, setIsInspecting] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoadSample = (presetId: string) => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setError(null);
    setUrl(preset.url);
    setTargetQuery(preset.targetQuery);
    setContent(preset.content);
    setInspection(null);
    setAudit(null);
    setInputMode("paste");
  };

  const handleRunFullUrlAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError("Enter a public URL to inspect, or switch to Paste Content mode.");
      return;
    }
    setError(null);
    setIsInspecting(true);
    try {
      const inspected = await inspectUrl(url.trim());
      setInspection(inspected);
      const extractedText = [
        inspected.title ? `Title: ${inspected.title}` : "",
        inspected.metaDescription ? `Meta Description: ${inspected.metaDescription}` : "",
        inspected.headings.length
          ? `Headings:\n${inspected.headings.map((h) => `${h.level.toUpperCase()}: ${h.text}`).join("\n")}`
          : "",
        inspected.cleanText,
      ]
        .filter(Boolean)
        .join("\n\n");
      setContent(extractedText);
      setIsInspecting(false);

      setIsAuditing(true);
      const auditResult = await runGeoAudit({
        url: inspected.url,
        targetQuery: targetQuery.trim(),
        content: extractedText,
        inspectionSummary: inspected,
      });
      setAudit(auditResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect and audit URL.");
    } finally {
      setIsInspecting(false);
      setIsAuditing(false);
    }
  };

  const handleRunPasteAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setError("Paste page copy or load a sample draft before running the audit.");
      return;
    }
    setError(null);
    setIsAuditing(true);
    try {
      const auditResult = await runGeoAudit({
        url: url.trim(),
        targetQuery: targetQuery.trim(),
        content: content.trim(),
        inspectionSummary: inspection,
      });
      setAudit(auditResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run GEO/AEO audit.");
    } finally {
      setIsAuditing(false);
    }
  };

  const statusIndicator = (status: string) => {
    if (status === "strong") {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Strong</span>
        </span>
      );
    }
    if (status === "needs_work") {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Needs Work</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Critical Gap</span>
      </span>
    );
  };

  const isBusy = isInspecting || isAuditing;

  return (
    <div className="space-y-6">
      {/* Input Workspace Panel */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Page &amp; Citation Readiness Audit
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Inspect a live URL (HTML, JSON-LD, robots.txt, llms.txt) or paste draft copy to benchmark answer extraction and citation signals.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start">
            <button
              type="button"
              onClick={() => setInputMode("url")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === "url"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Inspect Live URL
            </button>
            <button
              type="button"
              onClick={() => setInputMode("paste")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === "paste"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Paste Content
            </button>
          </div>
        </div>

        <form
          onSubmit={inputMode === "url" ? handleRunFullUrlAudit : handleRunPasteAudit}
          className="mt-5 space-y-4"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="audit-url"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Target Page URL {inputMode === "paste" ? "(optional reference)" : ""}
              </label>
              <input
                id="audit-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/docs/getting-started"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="audit-query"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Target AI Prompt / Search Question (optional)
              </label>
              <input
                id="audit-query"
                type="text"
                value={targetQuery}
                onChange={(e) => setTargetQuery(e.target.value)}
                placeholder="e.g., How does hybrid vector search improve RAG accuracy?"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
          </div>

          {inputMode === "paste" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="audit-content"
                  className="block text-xs font-medium text-slate-700"
                >
                  Page Copy, Markdown, or HTML Excerpt
                </label>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>Load sample:</span>
                  {SAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadSample(preset.id)}
                      className="text-blue-700 hover:text-blue-800 hover:underline font-medium cursor-pointer whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="audit-content"
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste your article, documentation, or product page copy here..."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 font-sans leading-relaxed"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-md"
            >
              <XCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {inputMode === "url" ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>Checks live DOM, JSON-LD, /robots.txt, and /llms.txt</span>
                </>
              ) : (
                <span>
                  {content.trim()
                    ? `${content.trim().split(/\s+/).length} words ready for evaluation`
                    : "Or switch to Inspect Live URL to crawl a public webpage"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {inputMode === "url" && (
                <button
                  type="button"
                  onClick={() => handleLoadSample("saas-docs")}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Try Sample Draft
                </button>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {isInspecting ? "Crawling Page & Policies..." : "Running GEO/AEO Audit..."}
                    </span>
                  </>
                ) : (
                  <>
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>{inputMode === "url" ? "Inspect & Audit URL" : "Run GEO/AEO Audit"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Loading Skeleton */}
      {isBusy && !audit && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="h-16 bg-slate-100 rounded" />
            <div className="h-16 bg-slate-100 rounded" />
            <div className="h-16 bg-slate-100 rounded" />
            <div className="h-16 bg-slate-100 rounded" />
          </div>
          <div className="h-40 bg-slate-100 rounded" />
        </div>
      )}

      {/* Deterministic Technical Telemetry (when URL inspected) */}
      {inspection && (
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Extracted Technical Telemetry
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-2xl">
                {inspection.url} · HTTP {inspection.httpStatus} ·{" "}
                {inspection.wordCount.toLocaleString()} words
              </p>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {inspection.headings.length} headings · {inspection.tableCount} tables ·{" "}
              {inspection.listCount} lists · {inspection.externalLinkCount} external links
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-4">
            <div>
              <div className="text-xs text-slate-500">JSON-LD Schemas</div>
              <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                {inspection.detectedSchemaTypes.length > 0
                  ? inspection.detectedSchemaTypes.join(", ")
                  : "None detected"}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">llms.txt Manifest</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">
                {inspection.llmsTxt.found
                  ? `Present (${inspection.llmsTxt.linkCount} links)`
                  : "Missing (404)"}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">AI Search Bots</div>
              <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                {
                  inspection.robotsTxt.crawlerDirectives.filter(
                    (d) =>
                      d.purpose === "Search & Citation" && d.status !== "blocked"
                  ).length
                }{" "}
                /{" "}
                {
                  inspection.robotsTxt.crawlerDirectives.filter(
                    (d) => d.purpose === "Search & Citation"
                  ).length
                }{" "}
                Accessible
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Canonical Tag</div>
              <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                {inspection.canonical || "Not declared"}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Audit Results */}
      {audit && (
        <div className="space-y-6">
          {/* Summary + Dimension Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-3xl">
                <div className="text-xs font-medium text-slate-500">
                  Diagnostic Summary
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {audit.summaryDiagnosis}
                </p>
              </div>
              <div className="shrink-0 flex items-baseline gap-2 lg:text-right">
                <span className="text-3xl font-bold text-slate-900 font-display tabular-nums">
                  {audit.overallReadiness}
                </span>
                <span className="text-sm text-slate-500 tabular-nums">/ 100 Readiness</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Audit Dimension</th>
                    <th className="py-2.5 px-4 text-right">Score</th>
                    <th className="py-2.5 px-4">State</th>
                    <th className="py-2.5 px-4">Observed Evidence</th>
                    <th className="py-2.5 px-4">Recommended Implementation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {audit.dimensions.map((dim) => (
                    <tr key={dim.name} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {dim.name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {dim.score}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {statusIndicator(dim.status)}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs leading-relaxed max-w-xs">
                        {dim.evidence}
                      </td>
                      <td className="py-3 px-4 text-slate-800 text-xs leading-relaxed max-w-xs">
                        {dim.fixAction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* AI Citation Preview Comparison */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Answer Engine Extraction Preview
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Target Prompt: {audit.aiCitationPreview.targetQuery}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateTool("optimizer")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 border border-blue-200 bg-blue-50/60 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Rewrite in Content Optimizer</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTool("schema")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-300 bg-white hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Generate Schema JSON-LD</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-medium text-slate-500">
                  Current Extracted Synthesis
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {audit.aiCitationPreview.currentSnippet}
                </p>
              </div>
              <div className="p-4 rounded-md bg-emerald-50/40 border border-emerald-200 space-y-2">
                <div className="text-xs font-medium text-emerald-800">
                  Target Answer-First Synthesis (Post-Implementation)
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">
                  {audit.aiCitationPreview.improvedSnippet}
                </p>
              </div>
            </div>
          </section>

          {/* Entities & Unverified Claims */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
                Entity Coverage Graph
              </h3>
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">
                  Detected Entities
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {audit.detectedEntities.length > 0
                    ? audit.detectedEntities.join(" · ")
                    : "None explicitly defined"}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs font-medium text-amber-800 mb-1.5">
                  Missing Expected Entities &amp; Attributes
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {audit.missingEntities.map((entity) => (
                    <li key={entity} className="flex items-start gap-2">
                      <span className="text-slate-400 select-none">–</span>
                      <span>{entity}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
                Claims Lacking Quantitative Proof or Attribution
              </h3>
              {audit.unverifiedClaims.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No unsupported claims flagged in this excerpt.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {audit.unverifiedClaims.map((item, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="text-sm font-medium text-slate-900">
                        “{item.claim}”
                      </div>
                      <div className="text-xs text-rose-700">{item.issue}</div>
                      <div className="text-xs text-slate-700">
                        Upgrade: {item.suggestedUpgrade}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Prioritized Action Checklist */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Prioritized Implementation Plan
              </h3>
            </div>
            <div className="divide-y divide-slate-200">
              {audit.prioritizedFixes.map((fix, idx) => (
                <div
                  key={idx}
                  className="px-6 py-4 flex flex-col md:flex-row md:items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={`font-semibold uppercase tracking-wide ${
                          fix.priority === "high"
                            ? "text-rose-700"
                            : fix.priority === "medium"
                              ? "text-amber-700"
                              : "text-slate-600"
                        }`}
                      >
                        {fix.priority} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{fix.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fix.impact}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {fix.title}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                      {fix.implementationNote}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Empty State */}
      {!isBusy && !audit && !inspection && (
        <section className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            Ready to audit your first URL or draft
          </h3>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Enter any live public URL above to inspect its live DOM, JSON-LD, robots.txt, and llms.txt — or load a sample draft to explore the GEO/AEO diagnostic workflow.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadSample(preset.id)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Load {preset.label}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
