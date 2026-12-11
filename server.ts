import express from "express";
import type { Request, Response } from "express";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import dns from "node:dns/promises";
import net from "node:net";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_TEXT = "gemini-4-hydrogen";

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      status: 500,
      message: "Gemini API key is missing. Configure GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API authorization failed. Check your API key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Gemini API rate limit or quota exceeded. Retry shortly or check Settings > Secrets.",
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message: `Requested Gemini model (${MODEL_TEXT}) was unavailable: ${raw}`,
    };
  }
  return { status: 500, message: raw || "Unexpected AI processing error." };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("ETIMEDOUT");
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    return (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80")
    );
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim().startsWith("http") ? rawUrl.trim() : `https://${rawUrl.trim()}`);
  } catch {
    throw new Error("Please enter a valid http:// or https:// URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }

  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local or internal hostnames cannot be inspected.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Private network IP addresses cannot be inspected.");
    }
    return parsed;
  }

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (resolved.length === 0 || resolved.some((entry) => isPrivateIp(entry.address))) {
      throw new Error("Target hostname resolved to a restricted network address.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("restricted")) {
      throw err;
    }
    throw new Error(`Could not resolve hostname "${host}". Verify the domain exists.`);
  }

  return parsed;
}

const TRACKED_AI_BOTS: Array<{
  bot: string;
  vendor: string;
  purpose: "Search & Citation" | "Model Training" | "Dual / Retrieval";
}> = [
  { bot: "OAI-SearchBot", vendor: "OpenAI", purpose: "Search & Citation" },
  { bot: "ChatGPT-User", vendor: "OpenAI", purpose: "Search & Citation" },
  { bot: "GPTBot", vendor: "OpenAI", purpose: "Model Training" },
  { bot: "PerplexityBot", vendor: "Perplexity", purpose: "Search & Citation" },
  { bot: "ClaudeBot", vendor: "Anthropic", purpose: "Dual / Retrieval" },
  { bot: "Google-Extended", vendor: "Google", purpose: "Model Training" },
  { bot: "Googlebot", vendor: "Google", purpose: "Search & Citation" },
  { bot: "Applebot-Extended", vendor: "Apple", purpose: "Model Training" },
  { bot: "Meta-ExternalAgent", vendor: "Meta", purpose: "Dual / Retrieval" },
  { bot: "CCBot", vendor: "Common Crawl", purpose: "Model Training" },
];

function parseRobotsTxtForAiBots(raw: string) {
  const lines = raw.split(/\r?\n/).map((l) => l.split("#")[0].trim());
  const blocks: Array<{ agents: string[]; allows: string[]; disallows: string[] }> = [];
  let current: { agents: string[]; allows: string[]; disallows: string[] } | null = null;

  for (const line of lines) {
    if (!line) continue;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();

    if (key === "user-agent") {
      if (!current || current.allows.length > 0 || current.disallows.length > 0) {
        current = { agents: [val.toLowerCase()], allows: [], disallows: [] };
        blocks.push(current);
      } else {
        current.agents.push(val.toLowerCase());
      }
    } else if (current) {
      if (key === "disallow") current.disallows.push(val);
      if (key === "allow") current.allows.push(val);
    }
  }

  return TRACKED_AI_BOTS.map((entry) => {
    const botLower = entry.bot.toLowerCase();
    const specificBlock = blocks.find((b) => b.agents.includes(botLower));
    const wildcardBlock = blocks.find((b) => b.agents.includes("*"));
    const targetBlock = specificBlock || wildcardBlock;

    if (!targetBlock) {
      return {
        ...entry,
        status: "unspecified" as const,
        ruleDetail: "No explicit directive (defaults to allowed)",
      };
    }

    const blocksAll = targetBlock.disallows.includes("/") && !targetBlock.allows.includes("/");
    const allowsRoot = targetBlock.allows.includes("/") || targetBlock.disallows.some((d) => d === "");

    if (blocksAll) {
      return {
        ...entry,
        status: "blocked" as const,
        ruleDetail: specificBlock ? `Disallow: / (${entry.bot})` : "Disallow: / (via * wildcard)",
      };
    }
    if (allowsRoot || targetBlock.disallows.length === 0) {
      return {
        ...entry,
        status: "allowed" as const,
        ruleDetail: specificBlock ? `Explicitly allowed (${entry.bot})` : "Allowed (via * rule)",
      };
    }
    return {
      ...entry,
      status: "allowed" as const,
      ruleDetail: `Partial restrictions (${targetBlock.disallows.slice(0, 2).join(", ")})`,
    };
  });
}

async function safeFetchText(url: string, timeoutMs = 9000): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "MeridianGEO-Inspector/1.0 (+https://developers.google.com/search)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      },
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

function extractSchemaTypes(obj: unknown, acc: Set<string>) {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    obj.forEach((item) => extractSchemaTypes(item, acc));
    return;
  }
  const record = obj as Record<string, unknown>;
  if (typeof record["@type"] === "string") {
    acc.add(record["@type"]);
  } else if (Array.isArray(record["@type"])) {
    record["@type"].forEach((t) => {
      if (typeof t === "string") acc.add(t);
    });
  }
  if (Array.isArray(record["@graph"])) {
    extractSchemaTypes(record["@graph"], acc);
  }
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post("/api/geo/inspect-url", async (req: Request, res: Response) => {
  try {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    if (!rawUrl.trim()) {
      res.status(400).json({ error: "Please provide a URL to inspect." });
      return;
    }

    const parsedUrl = await validatePublicUrl(rawUrl);
    const origin = parsedUrl.origin;

    const [pageRes, robotsRes, llmsRes] = await Promise.allSettled([
      safeFetchText(parsedUrl.toString(), 10000),
      safeFetchText(`${origin}/robots.txt`, 5000),
      safeFetchText(`${origin}/llms.txt`, 5000),
    ]);

    if (pageRes.status === "rejected" || !pageRes.value.ok) {
      const statusCode = pageRes.status === "fulfilled" ? pageRes.value.status : 0;
      const reason =
        pageRes.status === "rejected"
          ? pageRes.reason instanceof Error
            ? pageRes.reason.message
            : "Connection failed"
          : `HTTP ${statusCode}`;
      res.status(422).json({
        error: `Could not fetch ${parsedUrl.toString()} (${reason}). The site may block automated fetches; switch to "Paste Content / HTML" mode to analyze the page copy directly.`,
      });
      return;
    }

    const html = pageRes.value.text;
    const $ = cheerio.load(html);

    const title = $("title").first().text().trim() || "";
    const metaDescription = $('meta[name="description"]').attr("content")?.trim() || "";
    const canonical = $('link[rel="canonical"]').attr("href")?.trim() || "";
    const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || "";
    const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() || "";

    const headings: Array<{ level: "h1" | "h2" | "h3"; text: string }> = [];
    $("h1, h2, h3").each((_i, el) => {
      const tag = el.tagName.toLowerCase();
      const text = $(el).text().replace(/\s+/g, " ").trim();
      if (text && (tag === "h1" || tag === "h2" || tag === "h3")) {
        headings.push({ level: tag, text: text.slice(0, 160) });
      }
    });

    const jsonLdBlocks: Record<string, unknown>[] = [];
    const schemaTypes = new Set<string>();
    $('script[type="application/ld+json"]').each((_i, el) => {
      const rawJson = $(el).html()?.trim();
      if (!rawJson) return;
      try {
        const parsed = JSON.parse(rawJson);
        jsonLdBlocks.push(parsed);
        extractSchemaTypes(parsed, schemaTypes);
      } catch {
        // Ignore malformed script blocks during extraction
      }
    });

    let internalLinkCount = 0;
    let externalLinkCount = 0;
    $("a[href]").each((_i, el) => {
      const href = ($(el).attr("href") || "").trim();
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
      try {
        const linkUrl = new URL(href, origin);
        if (linkUrl.origin === origin) internalLinkCount++;
        else externalLinkCount++;
      } catch {
        internalLinkCount++;
      }
    });

    const listCount = $("ul, ol").length;
    const tableCount = $("table").length;

    const $content = cheerio.load(html);
    $content("script, style, noscript, svg, nav, footer, header, aside").remove();

    const paragraphs: string[] = [];
    $content("p").each((_i, el) => {
      const txt = $content(el).text().replace(/\s+/g, " ").trim();
      if (txt.length > 35) paragraphs.push(txt);
    });

    const leadParagraph = paragraphs[0] || "";
    const cleanTextRaw = ($content("main").text() || $content("body").text())
      .replace(/\s+/g, " ")
      .trim();
    const cleanText = cleanTextRaw.slice(0, 14000);
    const wordCount = cleanTextRaw ? cleanTextRaw.split(/\s+/).length : 0;

    const robotsRaw =
      robotsRes.status === "fulfilled" && robotsRes.value.ok ? robotsRes.value.text : "";
    const llmsRaw =
      llmsRes.status === "fulfilled" && llmsRes.value.ok ? llmsRes.value.text : "";

    const llmsLinkMatches = llmsRaw.match(/\[[^\]]+\]\([^)]+\)/g) || [];

    res.json({
      url: parsedUrl.toString(),
      origin,
      fetchedAt: new Date().toISOString(),
      httpStatus: pageRes.value.status,
      title,
      metaDescription,
      canonical,
      ogTitle,
      ogDescription,
      headings: headings.slice(0, 40),
      jsonLdBlocks,
      detectedSchemaTypes: Array.from(schemaTypes),
      wordCount,
      paragraphCount: paragraphs.length,
      listCount,
      tableCount,
      internalLinkCount,
      externalLinkCount,
      leadParagraph,
      cleanText,
      robotsTxt: {
        found: Boolean(robotsRaw.trim()),
        raw: robotsRaw.slice(0, 6000),
        crawlerDirectives: parseRobotsTxtForAiBots(robotsRaw),
      },
      llmsTxt: {
        found: Boolean(llmsRaw.trim()),
        raw: llmsRaw.slice(0, 6000),
        hasH1: /^#\s+.+/m.test(llmsRaw),
        hasBlockquote: /^>\s+.+/m.test(llmsRaw),
        linkCount: llmsLinkMatches.length,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to inspect URL.";
    res.status(400).json({ error: message });
  }
});

app.post("/api/geo/audit", async (req: Request, res: Response) => {
  try {
    const {
      url = "",
      targetQuery = "",
      content = "",
      inspectionSummary = null,
    } = req.body ?? {};

    if (!content.trim() && !inspectionSummary) {
      res.status(400).json({ error: "Provide page content or inspect a URL before running an audit." });
      return;
    }

    const ai = createAiClient();
    const prompt = `Analyze the following webpage/content for Generative Engine Optimization (GEO) and Answer Engine Optimization (AEO).

Target URL: ${url || "Not specified (Draft content)"}
Target User Query / Topic: ${targetQuery || "Infer the primary search & AI prompt intent from the page"}

${
  inspectionSummary
    ? `Extracted Technical Telemetry:
- Title: ${inspectionSummary.title}
- Meta Description: ${inspectionSummary.metaDescription}
- Headings count: ${inspectionSummary.headings?.length ?? 0}
- Existing JSON-LD Types: ${(inspectionSummary.detectedSchemaTypes || []).join(", ") || "None detected"}
- Word count: ${inspectionSummary.wordCount}, Tables: ${inspectionSummary.tableCount}, Lists: ${inspectionSummary.listCount}, External citations/links: ${inspectionSummary.externalLinkCount}
- llms.txt found: ${inspectionSummary.llmsTxt?.found ? "Yes" : "No"}
- robots.txt AI search bots allowed: ${(inspectionSummary.robotsTxt?.crawlerDirectives || [])
        .filter((d: { status: string }) => d.status === "allowed")
        .map((d: { bot: string }) => d.bot)
        .join(", ") || "Unknown"}`
    : ""
}

Page / Draft Content:
"""
${String(content).slice(0, 12000)}
"""

Evaluate strictly based on evidence present in the content and technical telemetry above:
1. Score 5 concrete dimensions (0-100):
   - Direct Answer & Snippet Extraction (40-60 word upfront answers, clear H2/H3 question framing)
   - Entity Clarity & Semantic Structure (unambiguous brand/product/topic definitions, heading hierarchy, lists/tables)
   - Quantitative Proof & Citation Density (specific numbers, benchmarks, primary sources, dates)
   - Structured Data & Schema Coverage (JSON-LD presence, FAQPage/Article/HowTo/Product depth)
   - AI Crawler & Retrieval Accessibility (llms.txt, robots.txt AI search crawlers, canonical cleanliness)
2. Identify detected entities vs. missing related entities AI engines expect for this topic.
3. Flag specific claims in the text that lack quantitative backing or source attribution, with concrete upgrades.
4. Provide an AI Citation Preview showing what an AI engine extracts currently vs. after implementing fixes.
5. Output prioritized, concrete implementation fixes.`;

    const result = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a senior Technical SEO, GEO, and Answer Engine Optimization architect. Ground every score, finding, and recommendation strictly in the supplied page content and telemetry. Be concrete, concise, and implementation-focused.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallReadiness: { type: Type.INTEGER },
              summaryDiagnosis: { type: Type.STRING },
              dimensions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    score: { type: Type.INTEGER },
                    status: { type: Type.STRING },
                    evidence: { type: Type.STRING },
                    fixAction: { type: Type.STRING },
                  },
                  required: ["name", "score", "status", "evidence", "fixAction"],
                },
              },
              detectedEntities: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingEntities: { type: Type.ARRAY, items: { type: Type.STRING } },
              unverifiedClaims: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    claim: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    suggestedUpgrade: { type: Type.STRING },
                  },
                  required: ["claim", "issue", "suggestedUpgrade"],
                },
              },
              aiCitationPreview: {
                type: Type.OBJECT,
                properties: {
                  targetQuery: { type: Type.STRING },
                  currentSnippet: { type: Type.STRING },
                  improvedSnippet: { type: Type.STRING },
                },
                required: ["targetQuery", "currentSnippet", "improvedSnippet"],
              },
              prioritizedFixes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    priority: { type: Type.STRING },
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    impact: { type: Type.STRING },
                    implementationNote: { type: Type.STRING },
                  },
                  required: ["priority", "category", "title", "impact", "implementationNote"],
                },
              },
            },
            required: [
              "overallReadiness",
              "summaryDiagnosis",
              "dimensions",
              "detectedEntities",
              "missingEntities",
              "unverifiedClaims",
              "aiCitationPreview",
              "prioritizedFixes",
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((result.text ?? "{}").trim());
    res.json(parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/geo/generate-schema", async (req: Request, res: Response) => {
  try {
    const {
      schemaTypes = ["Article", "FAQPage"],
      url = "",
      organizationName = "",
      authorName = "",
      sameAsLinks = "",
      includeSpeakable = true,
      content = "",
    } = req.body ?? {};

    if (!content.trim() && !url.trim()) {
      res.status(400).json({ error: "Provide page content or URL metadata to generate JSON-LD." });
      return;
    }

    const ai = createAiClient();
    const prompt = `Generate a valid, production-ready Schema.org JSON-LD @graph document optimized for Answer Engines and AI retrieval.

Requested Schema Types: ${Array.isArray(schemaTypes) ? schemaTypes.join(", ") : "Article, FAQPage"}
Canonical Page URL: ${url || "https://example.com/guide"}
Organization / Publisher Name: ${organizationName || "Infer from content or use placeholder if absent"}
Author / Expert Name: ${authorName || "Infer from content or omit if absent"}
Authority sameAs URLs: ${sameAsLinks || "None supplied"}
Include SpeakableSpecification: ${includeSpeakable ? "Yes (target .answer-lead and h1/h2 selectors)" : "No"}

Source Content:
"""
${String(content).slice(0, 10000)}
"""

Requirements:
- Return valid JSON-LD inside \`jsonLdString\` using "@context": "https://schema.org" and "@graph" linking entities via "@id".
- For FAQPage, extract real Q&A pairs directly from or implied by the source content (or create high-intent FAQ items grounded strictly in the facts provided).
- Never invent fake star ratings or fake review counts if none exist in the source content; flag missing properties in \`recommendedAdditions\`.`;

    const result = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a Schema.org structured data engineer. Output strictly valid JSON-LD adhering to Google Search & AI retrieval specifications.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              jsonLdString: { type: Type.STRING },
              detectedTypes: { type: Type.ARRAY, items: { type: Type.STRING } },
              requiredPropertiesPresent: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedAdditions: { type: Type.ARRAY, items: { type: Type.STRING } },
              implementationNotes: { type: Type.STRING },
            },
            required: [
              "jsonLdString",
              "detectedTypes",
              "requiredPropertiesPresent",
              "recommendedAdditions",
              "implementationNotes",
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((result.text ?? "{}").trim());
    // Ensure jsonLdString is formatted cleanly
    try {
      const reparsed = JSON.parse(parsed.jsonLdString);
      parsed.jsonLdString = JSON.stringify(reparsed, null, 2);
    } catch {
      // keep raw string if already formatted or handle on client
    }
    res.json(parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/geo/optimize-content", async (req: Request, res: Response) => {
  try {
    const {
      content = "",
      targetQuery = "",
      tone = "Authoritative & Concise",
    } = req.body ?? {};

    if (!content.trim()) {
      res.status(400).json({ error: "Provide draft or existing page content to optimize." });
      return;
    }

    const ai = createAiClient();
    const prompt = `Restructure and optimize the following content for Generative Engine Optimization (GEO) and Answer Engine Optimization (AEO).

Target Prompt / Search Query: ${targetQuery || "Infer the highest-value user question"}
Editorial Tone: ${tone}

Original Content:
"""
${String(content).slice(0, 12000)}
"""

Deliverables required:
1. \`directAnswerLead\`: A 40-60 word, self-contained direct answer paragraph suitable for immediate citation and featured snippet extraction (no fluff intro).
2. \`structuredKeyFacts\`: A crisp comparison or specification table (\`caption\`, \`headers\`, \`rows\`) extracting concrete facts, steps, or parameters from the source material.
3. \`faqBlocks\`: 4-5 conversational follow-up Q&A pairs matching AI search fan-out queries, each answer concise (2-3 sentences) and factual.
4. \`optimizedMarkdown\`: Complete restructured Markdown article incorporating the direct answer lead, question-phrased H2 headings, bulleted takeaways, table, and FAQ section.
5. \`semanticHtml\`: Clean semantic HTML5 markup (\`<article>\`, \`<section class="answer-lead">\`, \`<table>\`, \`<dl>\`) ready to embed.
6. \`optimizationNotes\`: 3-5 specific structural changes applied and why they improve LLM retrieval.`;

    const result = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          systemInstruction:
            "You are an AEO/GEO editorial architect. Preserve factual fidelity from the source text while restructuring into high-citation answer blocks, tables, and semantic HTML.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              directAnswerLead: { type: Type.STRING },
              structuredKeyFacts: {
                type: Type.OBJECT,
                properties: {
                  caption: { type: Type.STRING },
                  headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  rows: {
                    type: Type.ARRAY,
                    items: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
                required: ["caption", "headers", "rows"],
              },
              faqBlocks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                  },
                  required: ["question", "answer"],
                },
              },
              optimizedMarkdown: { type: Type.STRING },
              semanticHtml: { type: Type.STRING },
              optimizationNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              "directAnswerLead",
              "structuredKeyFacts",
              "faqBlocks",
              "optimizedMarkdown",
              "semanticHtml",
              "optimizationNotes",
            ],
          },
        },
      })
    );

    const parsed = JSON.parse((result.text ?? "{}").trim());
    res.json(parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/geo/generate-llms-txt", async (req: Request, res: Response) => {
  try {
    const {
      siteName = "",
      siteOrigin = "",
      siteSummary = "",
      pagesList = "",
    } = req.body ?? {};

    if (!siteName.trim() && !siteOrigin.trim() && !pagesList.trim()) {
      res.status(400).json({ error: "Provide a site name, origin URL, or page list to generate llms.txt." });
      return;
    }

    const ai = createAiClient();
    const prompt = `Generate a specification-compliant \`llms.txt\` file (per llmstxt.org) and a companion \`llms-full.txt\` architectural summary.

Site / Brand Name: ${siteName || "Site Documentation"}
Base Origin URL: ${siteOrigin || "https://example.com"}
Site Summary: ${siteSummary || "Infer from provided URLs and context"}
Key Pages / Navigation / Context:
"""
${String(pagesList).slice(0, 8000)}
"""

Format Rules for \`llms.txt\`:
- Start with \`# <Site Name>\` (H1)
- Next line: \`> <Concise 1-2 sentence blockquote describing what the product/site does and who it serves>\`
- Optional brief context paragraph
- Group URLs under logical \`## <Section>\` H2 headings (e.g., \`## Documentation\`, \`## Guides\`, \`## API & Reference\`, \`## Optional\`)
- Every link must use exact Markdown format: \`- [Page Title](https://...): One-sentence factual description of what an LLM retrieves from this page.\``;

    const result = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a technical documentation architect implementing the llmstxt.org specification cleanly and concisely.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              llmsTxt: { type: Type.STRING },
              llmsFullTxt: { type: Type.STRING },
              sectionsCount: { type: Type.INTEGER },
              linksCount: { type: Type.INTEGER },
              notes: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["llmsTxt", "llmsFullTxt", "sectionsCount", "linksCount", "notes"],
          },
        },
      })
    );

    const parsed = JSON.parse((result.text ?? "{}").trim());
    res.json(parsed);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/geo/probe-visibility", async (req: Request, res: Response) => {
  try {
    const { query = "", targetDomain = "" } = req.body ?? {};
    if (!query.trim()) {
      res.status(400).json({ error: "Enter a user prompt or search question to probe." });
      return;
    }

    const ai = createAiClient();
    const cleanDomain = targetDomain
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split("/")[0]
      .toLowerCase();

    // 1. Live Google Search Grounded query
    const groundedResponse = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: query.trim(),
        config: {
          tools: [{ googleSearch: {} }],
        },
      })
    );

    const synthesizedAnswer = (groundedResponse.text ?? "").trim();
    const rawChunks =
      groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

    const seenUris = new Set<string>();
    const citations: Array<{ uri: string; title: string; domain: string }> = [];

    for (const chunk of rawChunks) {
      const web = chunk?.web;
      if (web?.uri && !seenUris.has(web.uri)) {
        seenUris.add(web.uri);
        let domain = "";
        try {
          domain = new URL(web.uri).hostname.replace(/^www\./i, "").toLowerCase();
        } catch {
          domain = web.title || "unknown";
        }
        citations.push({
          uri: web.uri,
          title: web.title || domain,
          domain,
        });
      }
    }

    const domainCited = Boolean(
      cleanDomain &&
        (citations.some((c) => c.domain.includes(cleanDomain)) ||
          synthesizedAnswer.toLowerCase().includes(cleanDomain))
    );

    // 2. Analyze citation gaps based on the real grounded results
    const gapPrompt = `A user queried an AI answer engine with: "${query.trim()}"
Target brand/domain being tracked: ${cleanDomain || "None specified"}
Target domain appeared in grounded citations: ${domainCited ? "YES" : "NO"}

Actual Grounded Sources Cited:
${citations.map((c, idx) => `${idx + 1}. ${c.title} (${c.domain}) — ${c.uri}`).join("\n") || "No web grounding chunks returned."}

Synthesized Answer Excerpt:
"""
${synthesizedAnswer.slice(0, 2500)}
"""

Provide a concise citation share note and 3-5 concrete GEO/AEO implementation gaps explaining what the cited pages have (structure, comparison tables, authoritative data, schema) and what the target site should implement to earn or strengthen citations for this prompt.`;

    const gapResponse = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: gapPrompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              citationShareNotes: { type: Type.STRING },
              actionableGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["citationShareNotes", "actionableGaps"],
          },
        },
      })
    );

    const gapData = JSON.parse((gapResponse.text ?? "{}").trim());

    res.json({
      query: query.trim(),
      targetDomain: cleanDomain,
      synthesizedAnswer,
      citations,
      domainCited,
      citationShareNotes: gapData.citationShareNotes || "",
      actionableGaps: Array.isArray(gapData.actionableGaps) ? gapData.actionableGaps : [],
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const distDir = path.resolve(__dirname, "dist");
  const useViteMiddleware =
    process.env.NODE_ENV === "development" || !fs.existsSync(path.join(distDir, "index.html"));

  if (useViteMiddleware) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Meridian GEO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
