export interface SamplePreset {
  id: string;
  label: string;
  url: string;
  targetQuery: string;
  organizationName: string;
  content: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: "saas-docs",
    label: "B2B API Documentation",
    url: "https://docs.vectordb.example/guides/hybrid-search",
    targetQuery: "How does hybrid semantic and BM25 keyword search improve RAG accuracy?",
    organizationName: "VectorGrid Systems",
    content: `Hybrid Search Overview

Many modern AI applications struggle with retrieval accuracy when relying purely on dense vector embeddings. VectorGrid lets developers combine semantic similarity with lexical matching in a single query.

Why Use Hybrid Search?
Dense vectors understand synonyms and intent, while BM25 sparse vectors catch exact SKU numbers, error codes, and proper nouns. Combining both approaches gives teams much better results in production RAG pipelines.

How It Works
First, you index documents with both dense 1536-dimension embeddings and sparse SPLADE or BM25 token weights. Second, at query time, the engine executes both searches concurrently. Third, Reciprocal Rank Fusion (RRF) merges the two ranked result sets using a tunable alpha weight.

Configuration
Set alpha = 0.7 to favor semantic context or alpha = 0.3 when exact keyword matches matter most. Latency typically stays under 25ms at p95 for collections up to 10 million vectors.`,
  },
  {
    id: "fintech-guide",
    label: "Compliance & Pricing Guide",
    url: "https://ledgerflow.example/resources/soc2-automation-cost",
    targetQuery: "How much does SOC 2 Type II compliance automation cost in 2026?",
    organizationName: "LedgerFlow Security",
    content: `SOC 2 Compliance Guide for Growing Startups

Getting SOC 2 compliant used to take months of spreadsheets and manual screenshots. Today, compliance automation platforms connect directly to AWS, GitHub, and Okta to collect evidence continuously.

What Drives Total Cost?
Your total SOC 2 budget includes three components: the compliance software subscription, the independent CPA audit fee, and penetration testing. Most seed-stage startups spend significantly less when they automate evidence collection before engaging an auditor.

Type I vs Type II
SOC 2 Type I evaluates control design at a single point in time. Type II tests operational effectiveness over a 3 to 12 month observation window. Enterprise procurement teams almost always require Type II.

Timeline
With continuous monitoring enabled, teams typically complete readiness preparation in 3 to 6 weeks before entering their Type II observation window.`,
  },
  {
    id: "ecommerce-spec",
    label: "Hardware Product Spec",
    url: "https://nordicbrew.example/products/precision-burr-grinder-pro",
    targetQuery: "What burr size and retention does the Precision Burr Grinder Pro have?",
    organizationName: "NordicBrew Appliances",
    content: `Precision Burr Grinder Pro

Designed for specialty coffee bars and home espresso setups, the Precision Burr Grinder Pro delivers uniform particle distribution across 60 stepped micrometric settings.

Key Engineering Highlights
Equipped with 64mm flat DLC-coated steel burrs spinning at 1,100 RPM with a brushless DC motor. Low-retention vertical chute design keeps average coffee retention below 0.2 grams per 18g dose.

Specifications
- Burr geometry: 64mm flat diamond-like carbon steel
- Adjustment range: 60 steps (10 microns per click)
- Hopper capacity: 300g UV-tinted polycarbonate (single-dose bellows included)
- Dimensions: 130mm W x 210mm D x 340mm H
- Weight: 5.4 kg
- Warranty: 3-year commercial and residential parts coverage`,
  },
];

export interface AiCrawlerMeta {
  bot: string;
  vendor: string;
  purpose: "Search & Citation" | "Model Training" | "Dual / Retrieval";
  description: string;
  recommendedDefault: "Allow" | "Disallow";
}

export const AI_CRAWLER_CATALOG: AiCrawlerMeta[] = [
  {
    bot: "OAI-SearchBot",
    vendor: "OpenAI",
    purpose: "Search & Citation",
    description: "Indexes and surfaces live website links inside ChatGPT Search responses.",
    recommendedDefault: "Allow",
  },
  {
    bot: "ChatGPT-User",
    vendor: "OpenAI",
    purpose: "Search & Citation",
    description: "Real-time user-triggered fetcher when ChatGPT visits a cited page.",
    recommendedDefault: "Allow",
  },
  {
    bot: "PerplexityBot",
    vendor: "Perplexity",
    purpose: "Search & Citation",
    description: "Builds Perplexity's real-time answer index and footnote citations.",
    recommendedDefault: "Allow",
  },
  {
    bot: "Googlebot",
    vendor: "Google",
    purpose: "Search & Citation",
    description: "Core Google Search & AI Overviews indexing crawler.",
    recommendedDefault: "Allow",
  },
  {
    bot: "ClaudeBot",
    vendor: "Anthropic",
    purpose: "Dual / Retrieval",
    description: "Anthropic web retrieval and corpus crawler for Claude.",
    recommendedDefault: "Allow",
  },
  {
    bot: "GPTBot",
    vendor: "OpenAI",
    purpose: "Model Training",
    description: "Collects web data for OpenAI foundation model pre-training.",
    recommendedDefault: "Disallow",
  },
  {
    bot: "Google-Extended",
    vendor: "Google",
    purpose: "Model Training",
    description: "Controls whether content trains Gemini models (does not block Search/AI Overviews).",
    recommendedDefault: "Disallow",
  },
  {
    bot: "Applebot-Extended",
    vendor: "Apple",
    purpose: "Model Training",
    description: "Controls Apple Intelligence foundation model training usage.",
    recommendedDefault: "Disallow",
  },
  {
    bot: "Meta-ExternalAgent",
    vendor: "Meta",
    purpose: "Dual / Retrieval",
    description: "Fetches web content for Meta AI responses and model training.",
    recommendedDefault: "Disallow",
  },
  {
    bot: "CCBot",
    vendor: "Common Crawl",
    purpose: "Model Training",
    description: "Open web archive corpus widely used across LLM pre-training datasets.",
    recommendedDefault: "Disallow",
  },
];
