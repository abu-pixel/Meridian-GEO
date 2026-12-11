import { useEffect, useState } from "react";
import { CheckCircle2, Code2, Loader2, XCircle } from "lucide-react";
import type { SchemaGenerationResult, SchemaTemplateType } from "../types/geo";
import { generateSchemaJsonLd } from "../lib/api";
import { CodeBlock } from "./CodeBlock";

interface SchemaToolProps {
  url: string;
  content: string;
  schemaResult: SchemaGenerationResult | null;
  setSchemaResult: (val: SchemaGenerationResult | null) => void;
}

const SCHEMA_OPTIONS: Array<{ type: SchemaTemplateType; desc: string }> = [
  { type: "Article", desc: "Authorship, dates & headline authority" },
  { type: "FAQPage", desc: "Direct question-answer extraction pairs" },
  { type: "HowTo", desc: "Step-by-step procedural instructions" },
  { type: "Product", desc: "Specs, pricing offers & identifiers" },
  { type: "SoftwareApplication", desc: "OS, pricing & category metadata" },
  { type: "Organization", desc: "Brand @id, logo & sameAs links" },
];

export function SchemaTool({
  url,
  content,
  schemaResult,
  setSchemaResult,
}: SchemaToolProps) {
  const [selectedTypes, setSelectedTypes] = useState<SchemaTemplateType[]>([
    "Article",
    "FAQPage",
  ]);
  const [pageUrl, setPageUrl] = useState(url || "https://example.com/guide");
  const [organizationName, setOrganizationName] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [sameAsLinks, setSameAsLinks] = useState("");
  const [includeSpeakable, setIncludeSpeakable] = useState(true);
  const [localContent, setLocalContent] = useState(content);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (url) setPageUrl(url);
  }, [url]);

  useEffect(() => {
    if (content) setLocalContent(content);
  }, [content]);

  const toggleType = (type: SchemaTemplateType) => {
    setSelectedTypes((prev) =>
      prev.includes(type)
        ? prev.length > 1
          ? prev.filter((t) => t !== type)
          : prev
        : [...prev, type]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsGenerating(true);
    try {
      const res = await generateSchemaJsonLd({
        schemaTypes: selectedTypes,
        url: pageUrl.trim(),
        organizationName: organizationName.trim(),
        authorName: authorName.trim(),
        sameAsLinks: sameAsLinks.trim(),
        includeSpeakable,
        content: localContent.trim() || content.trim(),
      });
      setSchemaResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate JSON-LD schema.");
    } finally {
      setIsGenerating(false);
    }
  };

  let isValidJson = false;
  if (schemaResult?.jsonLdString) {
    try {
      JSON.parse(schemaResult.jsonLdString);
      isValidJson = true;
    } catch {
      isValidJson = false;
    }
  }

  const scriptTagOutput = schemaResult
    ? `<script type="application/ld+json">\n${schemaResult.jsonLdString}\n</script>`
    : "";

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Schema.org &amp; Linked JSON-LD Studio
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Synthesize connected <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">@graph</code> structured data linking your Organization, Author, Article, FAQPage, Product, and SpeakableSpecification nodes.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-5">
          <div>
            <div className="text-xs font-medium text-slate-700 mb-2">
              Select Schema Types to Connect in @graph
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {SCHEMA_OPTIONS.map((opt) => {
                const active = selectedTypes.includes(opt.type);
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => toggleType(opt.type)}
                    className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                      active
                        ? "border-blue-700 bg-blue-50/50 text-slate-900"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{opt.type}</span>
                      <span className="text-[11px] font-medium text-blue-700">
                        {active ? "Selected" : "Include"}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Canonical Page URL
              </label>
              <input
                type="text"
                value={pageUrl}
                onChange={(e) => setPageUrl(e.target.value)}
                placeholder="https://yourdomain.com/guides/topic"
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Organization / Publisher Name
              </label>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g., Meridian Systems Inc."
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Author / Subject Expert (optional)
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g., Dr. Elena Rostova"
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Authority sameAs URLs (Wikidata, LinkedIn, GitHub)
              </label>
              <input
                type="text"
                value={sameAsLinks}
                onChange={(e) => setSameAsLinks(e.target.value)}
                placeholder="https://www.wikidata.org/wiki/..., https://github.com/..."
                className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Source Content (auto-filled from Audit or paste custom text)
            </label>
            <textarea
              rows={5}
              value={localContent}
              onChange={(e) => setLocalContent(e.target.value)}
              placeholder="Paste the page content so FAQ items, HowTo steps, and entity facts reflect your actual copy..."
              className="w-full px-3.5 py-2 text-sm text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSpeakable}
                onChange={(e) => setIncludeSpeakable(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span>
                Include <code className="font-mono text-slate-900">SpeakableSpecification</code> CSS selectors for voice &amp; answer extraction
              </span>
            </label>

            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Synthesizing JSON-LD...</span>
                </>
              ) : (
                <>
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Generate Linked JSON-LD</span>
                </>
              )}
            </button>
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
        </form>
      </section>

      {schemaResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <CodeBlock
              title="Ready-to-Embed HTML <script> Snippet"
              subtitle={`Detected types: ${schemaResult.detectedTypes.join(", ")} · Syntax: ${
                isValidJson ? "Valid JSON-LD" : "Check formatting"
              }`}
              code={scriptTagOutput}
              filename="structured-data.jsonld.html"
              maxHeightClass="max-h-[520px]"
            />
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Validation &amp; Completeness
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    isValidJson ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {isValidJson ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Valid JSON</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Parse Warning</span>
                    </>
                  )}
                </span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">
                  Included Properties
                </div>
                <p className="text-xs text-slate-800 font-mono leading-relaxed">
                  {schemaResult.requiredPropertiesPresent.join(" · ")}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs font-medium text-amber-800 mb-1.5">
                  Recommended Additions Before Deploying
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {schemaResult.recommendedAdditions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-slate-400">–</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">
                  Implementation Note
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {schemaResult.implementationNotes}
                </p>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
