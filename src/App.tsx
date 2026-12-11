import { useEffect, useState } from "react";
import {
  Bot,
  Code2,
  Download,
  FileEdit,
  FileSearch,
  History,
  Menu,
  Radar,
  Trash2,
  X,
} from "lucide-react";
import type {
  ContentOptimizationResult,
  GeoAuditResult,
  LlmsTxtResult,
  PageInspectionResult,
  SavedWorkspaceSession,
  SchemaGenerationResult,
  ToolId,
  VisibilityProbeResult,
} from "./types/geo";
import { AuditTool } from "./components/AuditTool";
import { SchemaTool } from "./components/SchemaTool";
import { OptimizerTool } from "./components/OptimizerTool";
import { CrawlersTool } from "./components/CrawlersTool";
import { ProbeTool } from "./components/ProbeTool";

const STORAGE_KEY = "meridian_geo_sessions_v1";

const NAV_ITEMS: Array<{
  id: ToolId;
  label: string;
  breadcrumb: string;
  icon: typeof FileSearch;
}> = [
  {
    id: "audit",
    label: "Page & Citation Audit",
    breadcrumb: "Page & Citation Audit",
    icon: FileSearch,
  },
  {
    id: "schema",
    label: "Schema & JSON-LD",
    breadcrumb: "Schema & JSON-LD Studio",
    icon: Code2,
  },
  {
    id: "optimizer",
    label: "Content Optimizer",
    breadcrumb: "Answer-First Content Optimizer",
    icon: FileEdit,
  },
  {
    id: "crawlers",
    label: "Crawlers & llms.txt",
    breadcrumb: "AI Crawler Policy & llms.txt",
    icon: Bot,
  },
  {
    id: "probe",
    label: "Visibility Probe",
    breadcrumb: "Live Citation Probe",
    icon: Radar,
  },
];

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>("audit");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared cross-tool workspace state
  const [url, setUrl] = useState("");
  const [targetQuery, setTargetQuery] = useState("");
  const [content, setContent] = useState("");
  const [inspection, setInspection] = useState<PageInspectionResult | null>(null);
  const [audit, setAudit] = useState<GeoAuditResult | null>(null);
  const [schemaResult, setSchemaResult] = useState<SchemaGenerationResult | null>(null);
  const [optimized, setOptimized] = useState<ContentOptimizationResult | null>(null);
  const [llmsResult, setLlmsResult] = useState<LlmsTxtResult | null>(null);
  const [probeResult, setProbeResult] = useState<VisibilityProbeResult | null>(null);

  const [sessions, setSessions] = useState<SavedWorkspaceSession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedWorkspaceSession[]) : [];
    } catch {
      return [];
    }
  });

  // Automatically persist meaningful sessions locally
  useEffect(() => {
    if (!audit && !schemaResult && !optimized && !llmsResult && !probeResult) return;
    const label =
      inspection?.title ||
      url.trim() ||
      targetQuery.trim() ||
      "Untitled GEO Workspace";
    const sessionKey = url.trim() || targetQuery.trim() || "draft-session";

    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sessionKey);
      const next: SavedWorkspaceSession[] = [
        {
          id: sessionKey,
          label: label.slice(0, 48),
          url,
          targetQuery,
          updatedAt: new Date().toISOString(),
          inspection,
          audit,
          schema: schemaResult,
          optimized,
          llms: llmsResult,
          probe: probeResult,
        },
        ...filtered,
      ].slice(0, 8);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota error
      }
      return next;
    });
  }, [audit, schemaResult, optimized, llmsResult, probeResult, inspection, url, targetQuery]);

  const loadSession = (session: SavedWorkspaceSession) => {
    setUrl(session.url);
    setTargetQuery(session.targetQuery);
    setInspection(session.inspection);
    setAudit(session.audit);
    setSchemaResult(session.schema);
    setOptimized(session.optimized);
    setLlmsResult(session.llms);
    setProbeResult(session.probe);
    if (session.inspection?.cleanText) {
      setContent(session.inspection.cleanText);
    }
    setMobileMenuOpen(false);
  };

  const deleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleExportBundle = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      url: url || null,
      targetQuery: targetQuery || null,
      audit,
      schemaJsonLd: schemaResult,
      optimizedContent: optimized,
      llmsTxt: llmsResult,
      visibilityProbe: probeResult,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = "meridian-geo-implementation-bundle.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTool) || NAV_ITEMS[0];
  const hasExportableArtifacts = Boolean(
    audit || schemaResult || optimized || llmsResult || probeResult
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Meridian GEO
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTool(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Saved Local Workspace Sessions */}
      <div className="mt-4 px-4 pt-4 border-t border-slate-200 flex-1 overflow-y-auto">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2.5">
          <History className="w-3.5 h-3.5" />
          <span>Recent Workspaces</span>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-400 leading-relaxed">
            Run an audit, schema build, or probe to save snapshots locally.
          </p>
        ) : (
          <div className="space-y-1.5">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md hover:bg-slate-100 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => loadSession(s)}
                  className="min-w-0 text-left flex-1 cursor-pointer"
                >
                  <div className="text-xs font-medium text-slate-800 truncate">
                    {s.label}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {s.audit ? `${s.audit.overallReadiness}/100` : "Saved draft"} ·{" "}
                    {new Date(s.updatedAt).toLocaleDateString()}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSession(s.id)}
                  aria-label={`Remove ${s.label}`}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-700 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[260px] max-w-[80vw] bg-white h-full border-r border-slate-200 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, Single Primary Action on Right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="font-medium text-slate-900 whitespace-nowrap">
                Meridian GEO
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{currentNav.breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportBundle}
              disabled={!hasExportableArtifacts}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Bundle</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full mx-auto">
          {activeTool === "audit" && (
            <AuditTool
              url={url}
              setUrl={setUrl}
              targetQuery={targetQuery}
              setTargetQuery={setTargetQuery}
              content={content}
              setContent={setContent}
              inspection={inspection}
              setInspection={setInspection}
              audit={audit}
              setAudit={setAudit}
              onNavigateTool={setActiveTool}
            />
          )}

          {activeTool === "schema" && (
            <SchemaTool
              url={url}
              content={content}
              schemaResult={schemaResult}
              setSchemaResult={setSchemaResult}
            />
          )}

          {activeTool === "optimizer" && (
            <OptimizerTool
              content={content}
              targetQuery={targetQuery}
              optimized={optimized}
              setOptimized={setOptimized}
            />
          )}

          {activeTool === "crawlers" && (
            <CrawlersTool
              url={url}
              inspection={inspection}
              llmsResult={llmsResult}
              setLlmsResult={setLlmsResult}
            />
          )}

          {activeTool === "probe" && (
            <ProbeTool
              url={url}
              targetQuery={targetQuery}
              probeResult={probeResult}
              setProbeResult={setProbeResult}
            />
          )}
        </main>
      </div>
    </div>
  );
}
