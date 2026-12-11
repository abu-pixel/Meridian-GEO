import { useEffect, useState } from "react";
import { FileEdit, Loader2, XCircle } from "lucide-react";
import type { ContentOptimizationResult } from "../types/geo";
import { optimizeContentForGeo } from "../lib/api";
import { CodeBlock } from "./CodeBlock";

interface OptimizerToolProps {
  content: string;
  targetQuery: string;
  optimized: ContentOptimizationResult | null;
  setOptimized: (val: ContentOptimizationResult | null) => void;
}

const TONE_OPTIONS = [
  "Authoritative & Concise",
  "Technical Documentation",
  "Executive Briefing",
  "Buyer Comparison Guide",
];

export function OptimizerTool({
  content,
  targetQuery,
  optimized,
  setOptimized,
}: OptimizerToolProps) {
  const [localContent, setLocalContent] = useState(content);
  const [localQuery, setLocalQuery] = useState(targetQuery);
  const [tone, setTone] = useState(TONE_OPTIONS[0]);
  const [outputTab, setOutputTab] = useState<"structured" | "markdown" | "html">("structured");
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (content) setLocalContent(content);
  }, [content]);

  useEffect(() => {
    if (targetQuery) setLocalQuery(targetQuery);
  }, [targetQuery]);

  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    const source = localContent.trim() || content.trim();
    if (!source) {
      setError("Paste draft copy or run a URL Audit first to supply content.");
      return;
    }
    setError(null);
    setIsOptimizing(true);
    try {
      const res = await optimizeContentForGeo({
        content: source,
        targetQuery: localQuery.trim() || targetQuery.trim(),
        tone,
      });
      setOptimized(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to optimize content.");
    } finally {
      setIsOptimizing(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Answer-First Content &amp; Snippet Optimizer
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Restructure existing copy into a 40–60 word direct answer lead, structured comparison table, and fan-out Q&amp;A blocks engineered for LLM retrieval.
          </p>
        </div>

        <form onSubmit={handleOptimize} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Question / Prompt Intent
              </label>
              <input
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="e.g., How does hybrid semantic and BM25 search improve RAG accuracy?"
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Editorial Register
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Source Copy to Restructure
            </label>
            <textarea
              rows={6}
              value={localContent}
              onChange={(e) => setLocalContent(e.target.value)}
              placeholder="Paste your article, product overview, or documentation draft..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 leading-relaxed"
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

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isOptimizing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isOptimizing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Restructuring Copy...</span>
                </>
              ) : (
                <>
                  <FileEdit className="w-3.5 h-3.5" />
                  <span>Generate Answer-First Rewrite</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {optimized && (
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setOutputTab("structured")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === "structured"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Structured Blocks
              </button>
              <button
                type="button"
                onClick={() => setOutputTab("markdown")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === "markdown"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Full Markdown
              </button>
              <button
                type="button"
                onClick={() => setOutputTab("html")}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  outputTab === "html"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semantic HTML5
              </button>
            </div>
          </div>

          {outputTab === "structured" && (
            <div className="space-y-6">
              {/* Direct Answer Lead */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Direct Answer Lead (40–60 Word Extractable Block)
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {optimized.directAnswerLead.split(/\s+/).filter(Boolean).length} words
                  </span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed pt-1">
                  {optimized.directAnswerLead}
                </p>
              </div>

              {/* Structured Key Facts Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {optimized.structuredKeyFacts.caption || "Structured Key Facts Table"}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                        {optimized.structuredKeyFacts.headers.map((header, i) => (
                          <th key={i} className="py-2.5 px-4">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs text-slate-800">
                      {optimized.structuredKeyFacts.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/70">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-3 px-4 ${cIdx === 0 ? "font-medium text-slate-900" : "text-slate-700"}`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Fan-Out Q&A Blocks */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                  Conversational Fan-Out Q&amp;A Blocks
                </h3>
                <div className="divide-y divide-slate-200">
                  {optimized.faqBlocks.map((faq, idx) => (
                    <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="text-sm font-semibold text-slate-900">
                        {faq.question}
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Structural Notes */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Applied AEO/GEO Transformations
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {optimized.optimizationNotes.map((note, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-slate-400">–</span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {outputTab === "markdown" && (
            <CodeBlock
              title="Restructured Markdown Document"
              subtitle="Includes Direct Answer Lead, Question H2s, Table & FAQ Section"
              code={optimized.optimizedMarkdown}
              filename="optimized-page.md"
              maxHeightClass="max-h-[560px]"
            />
          )}

          {outputTab === "html" && (
            <CodeBlock
              title="Semantic HTML5 Markup"
              subtitle="Uses <article>, <section class='answer-lead'>, <table>, and clean heading hierarchy"
              code={optimized.semanticHtml}
              filename="optimized-page.html"
              maxHeightClass="max-h-[560px]"
            />
          )}
        </section>
      )}
    </div>
  );
}
