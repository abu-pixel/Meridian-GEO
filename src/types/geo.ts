export type ToolId = 'audit' | 'schema' | 'optimizer' | 'crawlers' | 'probe';

export type SchemaTemplateType =
  | 'FAQPage'
  | 'Article'
  | 'HowTo'
  | 'Product'
  | 'SoftwareApplication'
  | 'Organization';

export interface HeadingNode {
  level: 'h1' | 'h2' | 'h3';
  text: string;
}

export interface CrawlerDirective {
  bot: string;
  vendor: string;
  purpose: 'Search & Citation' | 'Model Training' | 'Dual / Retrieval';
  status: 'allowed' | 'blocked' | 'unspecified';
  ruleDetail: string;
}

export interface PageInspectionResult {
  url: string;
  origin: string;
  fetchedAt: string;
  httpStatus: number;
  title: string;
  metaDescription: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  headings: HeadingNode[];
  jsonLdBlocks: Record<string, unknown>[];
  detectedSchemaTypes: string[];
  wordCount: number;
  paragraphCount: number;
  listCount: number;
  tableCount: number;
  internalLinkCount: number;
  externalLinkCount: number;
  leadParagraph: string;
  cleanText: string;
  robotsTxt: {
    found: boolean;
    raw: string;
    crawlerDirectives: CrawlerDirective[];
  };
  llmsTxt: {
    found: boolean;
    raw: string;
    hasH1: boolean;
    hasBlockquote: boolean;
    linkCount: number;
  };
}

export interface AuditDimension {
  name: string;
  score: number;
  status: 'strong' | 'needs_work' | 'critical';
  evidence: string;
  fixAction: string;
}

export interface UnverifiedClaim {
  claim: string;
  issue: string;
  suggestedUpgrade: string;
}

export interface PrioritizedFix {
  priority: 'high' | 'medium' | 'low';
  category: string;
  title: string;
  impact: string;
  implementationNote: string;
}

export interface GeoAuditResult {
  overallReadiness: number;
  summaryDiagnosis: string;
  dimensions: AuditDimension[];
  detectedEntities: string[];
  missingEntities: string[];
  unverifiedClaims: UnverifiedClaim[];
  aiCitationPreview: {
    targetQuery: string;
    currentSnippet: string;
    improvedSnippet: string;
  };
  prioritizedFixes: PrioritizedFix[];
}

export interface SchemaGenerationResult {
  jsonLdString: string;
  detectedTypes: string[];
  requiredPropertiesPresent: string[];
  recommendedAdditions: string[];
  implementationNotes: string;
}

export interface ContentOptimizationResult {
  directAnswerLead: string;
  structuredKeyFacts: {
    caption: string;
    headers: string[];
    rows: string[][];
  };
  faqBlocks: {
    question: string;
    answer: string;
  }[];
  optimizedMarkdown: string;
  semanticHtml: string;
  optimizationNotes: string[];
}

export interface LlmsTxtResult {
  llmsTxt: string;
  llmsFullTxt: string;
  sectionsCount: number;
  linksCount: number;
  notes: string[];
}

export interface GroundedCitation {
  uri: string;
  title: string;
  domain: string;
}

export interface VisibilityProbeResult {
  query: string;
  targetDomain: string;
  synthesizedAnswer: string;
  citations: GroundedCitation[];
  domainCited: boolean;
  citationShareNotes: string;
  actionableGaps: string[];
}

export interface SavedWorkspaceSession {
  id: string;
  label: string;
  url: string;
  targetQuery: string;
  updatedAt: string;
  inspection: PageInspectionResult | null;
  audit: GeoAuditResult | null;
  schema: SchemaGenerationResult | null;
  optimized: ContentOptimizationResult | null;
  llms: LlmsTxtResult | null;
  probe: VisibilityProbeResult | null;
}
