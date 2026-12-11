import { useEffect, useMemo, useState } from "react";
import { Bot, Loader2, XCircle } from "lucide-react";
import type { LlmsTxtResult, PageInspectionResult } from "../types/geo";
import { generateLlmsTxt } from "../lib/api";
import { AI_CRAWLER_CATALOG } from "../lib/presets";
import { CodeBlock } from "./CodeBlock";

interface CrawlersToolProps {
  url: string;
  inspection: PageInspectionResult | null;
  llmsResult: LlmsTxtResult | null;
  setLlmsResult: (val: LlmsTxtResult | null) => void;
}

type PolicyChoice = "allow" | "disallow";

export function CrawlersTool({
  url,
  inspection,
  llmsResult,
  setLlmsResult,
}: CrawlersToolProps) {
  const defaultOrigin = useMemo(() => {
    if (inspection?.origin) return inspection.origin;
    try {
      if (url.trim()) {
        return new URL(url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`)
          .origin;
      }
    } catch {
      // ignore
    }
    return "https://example.com";
  }, [url, inspection]);

  const [policies, setPolicies] = useState<Record<string, PolicyChoice>>(() => {
    const initial: Record<string, PolicyChoice> = {};
    for (const c of AI_CRAWLER_CATALOG) {
      initial[c.bot] = c.recommendedDefault === "Allow" ? "allow" : "disallow";
    }
    return initial;
  });
  const [disallowPaths, setDisallowPaths] = useState("/admin/\n/api/private/");
  const [sitemapUrl, setSitemapUrl] = useState(`${defaultOrigin}/sitemap.xml`);

  const [siteName, setSiteName] = useState(inspection?.title || "");
  const [siteOrigin, setSiteOrigin] = useState(defaultOrigin);
  const [siteSummary, setSiteSummary] = useState(inspection?.metaDescription || "");
  const [pagesList, setPagesList] = useState(
    inspection
      ? `${inspection.url} - ${inspection.title || "Main Page"}\n${defaultOrigin}/docs - Technical Documentation\n${defaultOrigin}/pricing - Plans and Specifications`
      : `${defaultOrigin}/docs - Technical Documentation & Quickstart\n${defaultOrigin}/guides/architecture - System Architecture Overview\n${defaultOrigin}/pricing - Plans, Limits, and Enterprise SLA`
  );
  const [isGeneratingLlms, setIsGeneratingLlms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"robots" | "llms">("robots");

  useEffect(() => {
    setSiteOrigin(defaultOrigin);
    setSitemapUrl(`${defaultOrigin}/sitemap.xml`);
  }, [defaultOrigin]);

  useEffect(() => {
    if (inspection?.title) setSiteName(inspection.title);
    if (inspection?.metaDescription) setSiteSummary(inspection.metaDescription);
  }, [inspection]);

  const applyPresetPolicy = (preset: "citation-only" | "allow-all" | "block-all-ai") => {
    const next: Record<string, PolicyChoice> = {};
    for (const c of AI_CRAWLER_CATALOG) {
      if (preset === "allow-all") {
        next[c.bot] = "allow";
      } else if (preset === "block-all-ai") {
        next[c.bot] = c.bot === "Googlebot" ? "allow" : "disallow";
      } else {
        next[c.bot] = c.purpose === "Model Training" ? "disallow" : "allow";
      }
    }
    setPolicies(next);
  };

  const generatedRobotsTxt = useMemo(() => {
    const extraDisallows = disallowPaths
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const blocks: string[] = [
      "# Standard Web Crawlers",
      "User-agent: *",
      "Allow: /",
      ...extraDisallows.map((p) => `Disallow: ${p}`),
      "",
      "# AI Search, Retrieval & Training Policies",
    ];

    for (const crawler of AI_CRAWLER_CATALOG) {
      const choice = policies[crawler.bot] || "allow";
      blocks.push(`# ${crawler.vendor} · ${crawler.purpose}`);
      blocks.push(`User-agent: ${crawler.bot}`);
      if (choice === "allow") {
        blocks.push("Allow: /");
        extraDisallows.forEach((p) => blocks.push(`Disallow: ${p}`));
      } else {
        blocks.push("Disallow: /");
      }
      blocks.push("");
    }

    if (sitemapUrl.trim()) {
      blocks.push(`Sitemap: ${sitemapUrl.trim()}`);
    }

    return blocks.join("\n").trim();
  }, [policies, disallowPaths, sitemapUrl]);

  const handleGenerateLlms = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsGeneratingLlms(true);
    try {
      const res = await generateLlmsTxt({
        siteName: siteName.trim() || "Product Documentation",
        siteOrigin: siteOrigin.trim() || defaultOrigin,
        siteSummary: siteSummary.trim(),
        pagesList: pagesList.trim(),
      });
      setLlmsResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate llms.txt.");
    } finally {
      setIsGeneratingLlms(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            AI Crawler Policy &amp; llms.txt Builder
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Separate search citation crawlers from foundation model training bots, and generate a spec-compliant <code className="text-xs font-mono bg-slate-100 px-1 py-0.5 rounded">/llms.txt</code> manifest.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab("robots")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "robots"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            robots.txt AI Matrix
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("llms")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "llms"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            llms.txt Generator
          </button>
        </div>
      </div>

      {activeTab === "robots" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900">
                Bot Directive Matrix
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyPresetPolicy("citation-only")}
                  className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  Allow Citations · Block Training
                </button>
                <button
                  type="button"
                  onClick={() => applyPresetPolicy("allow-all")}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  Allow All
                </button>
                <button
                  type="button"
                  onClick={() => applyPresetPolicy("block-all-ai")}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  Strict Opt-Out
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">User-Agent</th>
                    <th className="py-2.5 px-4">Classification</th>
                    <th className="py-2.5 px-4">Live Site Status</th>
                    <th className="py-2.5 px-4 text-right">Policy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {AI_CRAWLER_CATALOG.map((crawler) => {
                    const liveEntry = inspection?.robotsTxt.crawlerDirectives.find(
                      (d) => d.bot === crawler.bot
                    );
                    const choice = policies[crawler.bot] || "allow";
                    return (
                      <tr key={crawler.bot} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold text-slate-900">
                            {crawler.bot}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {crawler.vendor} · {crawler.description}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {crawler.purpose}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                          {liveEntry ? (
                            <span
                              className={
                                liveEntry.status === "blocked"
                                  ? "text-rose-700 font-medium"
                                  : "text-emerald-700 font-medium"
                              }
                            >
                              {liveEntry.status === "blocked" ? "Blocked" : "Accessible"}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded border border-slate-200">
                            <button
                              type="button"
                              onClick={() =>
                                setPolicies((p) => ({ ...p, [crawler.bot]: "allow" }))
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                choice === "allow"
                                  ? "bg-white text-emerald-700 shadow-sm"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Allow
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPolicies((p) => ({ ...p, [crawler.bot]: "disallow" }))
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                choice === "disallow"
                                  ? "bg-white text-rose-700 shadow-sm"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Block
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/50">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Protected Paths (one per line)
                </label>
                <textarea
                  rows={2}
                  value={disallowPaths}
                  onChange={(e) => setDisallowPaths(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  XML Sitemap URL
                </label>
                <input
                  type="text"
                  value={sitemapUrl}
                  onChange={(e) => setSitemapUrl(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </section>

          <div className="lg:col-span-5">
            <CodeBlock
              title="Generated robots.txt"
              subtitle="Deploy at domain root (/robots.txt)"
              code={generatedRobotsTxt}
              filename="robots.txt"
              maxHeightClass="max-h-[640px]"
            />
          </div>
        </div>
      )}

      {activeTab === "llms" && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <form onSubmit={handleGenerateLlms} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Site or Product Name
                  </label>
                  <input
                    type="text"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    placeholder="e.g., VectorGrid Documentation"
                    className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Base Origin URL
                  </label>
                  <input
                    type="text"
                    value={siteOrigin}
                    onChange={(e) => setSiteOrigin(e.target.value)}
                    placeholder="https://docs.example.com"
                    className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Site Summary (1–2 sentences for the top blockquote)
                </label>
                <input
                  type="text"
                  value={siteSummary}
                  onChange={(e) => setSiteSummary(e.target.value)}
                  placeholder="Concise summary of what your site covers and primary audience..."
                  className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Priority Pages, Sitemap URLs, or Navigation Structure
                </label>
                <textarea
                  rows={5}
                  value={pagesList}
                  onChange={(e) => setPagesList(e.target.value)}
                  placeholder="List key URLs and brief descriptions, one per line..."
                  className="w-full px-3.5 py-2 text-xs font-mono text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-md"
                >
                  <XCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isGeneratingLlms}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isGeneratingLlms ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Synthesizing llms.txt...</span>
                    </>
                  ) : (
                    <>
                      <Bot className="w-3.5 h-3.5" />
                      <span>Generate llms.txt &amp; llms-full.txt</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {llmsResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CodeBlock
                title="/llms.txt (Index Manifest)"
                subtitle={`${llmsResult.sectionsCount} sections · ${llmsResult.linksCount} curated links`}
                code={llmsResult.llmsTxt}
                filename="llms.txt"
                maxHeightClass="max-h-[460px]"
              />
              <CodeBlock
                title="/llms-full.txt (Expanded Context)"
                subtitle="Single-file reference digest for context-window ingestion"
                code={llmsResult.llmsFullTxt}
                filename="llms-full.txt"
                maxHeightClass="max-h-[460px]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
