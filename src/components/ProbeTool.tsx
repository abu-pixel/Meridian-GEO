import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Radar, Search, XCircle } from "lucide-react";
import type { VisibilityProbeResult } from "../types/geo";
import { probeAiVisibility } from "../lib/api";

interface ProbeToolProps {
  url: string;
  targetQuery: string;
  probeResult: VisibilityProbeResult | null;
  setProbeResult: (val: VisibilityProbeResult | null) => void;
}

export function ProbeTool({
  url,
  targetQuery,
  probeResult,
  setProbeResult,
}: ProbeToolProps) {
  const initialDomain = (() => {
    try {
      if (url.trim()) {
        return new URL(url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`)
          .hostname.replace(/^www\./i, "");
      }
    } catch {
      // ignore
    }
    return "";
  })();

  const [query, setQuery] = useState(
    targetQuery || "What are the best open-source vector databases for hybrid RAG search?"
  );
  const [targetDomain, setTargetDomain] = useState(initialDomain);
  const [isProbing, setIsProbing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (targetQuery) setQuery(targetQuery);
  }, [targetQuery]);

  useEffect(() => {
    if (initialDomain) setTargetDomain(initialDomain);
  }, [initialDomain]);

  const handleProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setError("Enter a prompt or search question to probe.");
      return;
    }
    setError(null);
    setIsProbing(true);
    try {
      const res = await probeAiVisibility({
        query: query.trim(),
        targetDomain: targetDomain.trim(),
      });
      setProbeResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run visibility probe.");
    } finally {
      setIsProbing(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Live Search Grounding &amp; Citation Probe
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Execute a real web-grounded AI prompt to inspect which domains and URLs earn live citations right now, and identify structural gaps keeping your site out of the answer.
          </p>
        </div>

        <form onSubmit={handleProbe} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                User Prompt / Discovery Question
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., How does SOC 2 Type II automation reduce audit prep time?"
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tracked Domain (optional)
              </label>
              <input
                type="text"
                value={targetDomain}
                onChange={(e) => setTargetDomain(e.target.value)}
                placeholder="e.g., yourdomain.com"
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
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

          <div className="flex items-center justify-between gap-4">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Uses live Google Search grounding to retrieve real cited sources</span>
            </div>
            <button
              type="submit"
              disabled={isProbing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isProbing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Probing Grounded Citations...</span>
                </>
              ) : (
                <>
                  <Radar className="w-3.5 h-3.5" />
                  <span>Run Live Citation Probe</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {probeResult && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Grounded Answer */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">
                  Grounded Answer Synthesis
                </h3>
                {probeResult.targetDomain && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      probeResult.domainCited ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {probeResult.domainCited ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{probeResult.targetDomain} cited</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{probeResult.targetDomain} not cited</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {probeResult.synthesizedAnswer}
              </div>
            </section>

            {/* Real Grounded Sources */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Grounded Web Citations
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {probeResult.citations.length} sources
                </span>
              </div>
              {probeResult.citations.length === 0 ? (
                <div className="p-5 text-xs text-slate-600">
                  No external grounding chunks were returned for this query.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {probeResult.citations.map((cite, idx) => (
                    <a
                      key={cite.uri}
                      href={cite.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-3 px-5 py-3 hover:bg-slate-50 transition-colors group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 group-hover:text-blue-700 truncate">
                          <span className="text-slate-400 font-mono mr-2 tabular-nums">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          {cite.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                          {cite.domain}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Citation Gap Analysis */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              Citation Competitive Gap &amp; Next Actions
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {probeResult.citationShareNotes}
            </p>
            <ul className="space-y-2 pt-2 text-sm text-slate-800">
              {probeResult.actionableGaps.map((gap, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="text-blue-700 font-mono text-xs mt-0.5 tabular-nums">
                    {String(i + 1).padStart(2, "0")}.
                  </span>
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
