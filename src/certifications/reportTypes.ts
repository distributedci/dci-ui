import type { VulnerabilityScan } from "./types";

export type ScanReference = Pick<VulnerabilityScan, "id" | "certification_id">;
export type ReportReference = ScanReference & { report_id: string };

export interface VulnerabilityScanReport {
  id: string;
  scan_id: string;
  state: "active" | "archived" | "inactive";
  created_at: string;
  updated_at: string;
}

export interface VulnerabilityScanReportsResponse {
  vulnerability_scan_reports: VulnerabilityScanReport[];
  _meta: { count: number };
}

export interface ReportMetrics {
  successRate?: number | null;
  mismatchRate?: number | null;
  totalRecords?: number | null;
  mismatches?: number | null;
  missingDataCount?: number | null;
  evaluableRecords?: number | null;
  excludedRecords?: number | null;
  rhsaMismatches?: number | null;
  total_analyzed?: number | null;
  pass_count?: number | null;
  fail_count?: number | null;
  needs_review_count?: number | null;
  presentCount?: number | null;
  matchCount?: number | null;
  failedCves?: string[] | null;
}

interface PackageRecord {
  cveId?: string | null;
  packageName?: string | null;
  version?: string | null;
  compareRHUrl?: string | null;
}

export interface SeverityReportRecord extends PackageRecord {
  partnerSeverity?: string | null;
  redHatSeverity?: string | null;
  severityMatch?: boolean | null;
  severityMismatchType?: string | null;
}

export interface CvssReportRecord extends PackageRecord {
  partnerCvss?: string | number | null;
  redhatCvss?: string | number | null;
  redhatBaseScore?: number | null;
  cvssMatch?: boolean | null;
  cvssMismatchType?: string | null;
}

export interface RhsaReportRecord extends PackageRecord {
  advisory?: string | null;
  advisoryLink?: string | null;
  correctRhsa?: string | null;
  correctRhsaLink?: string | null;
  rhsaMatch?: boolean | null;
  rhsaMatchStatus?: string | null;
}

export interface PackageReportRecord {
  cveId?: string | null;
  partnerPackage?: string | null;
  partnerVersion?: string | null;
  redhatPackage?: string | null;
  redhatVersion?: string | null;
  packagePresent?: string | null;
  versionMatch?: string | null;
  manifestImage?: string | null;
  manifestTag?: string | null;
}

export interface AffectednessReportRecord {
  cve_id?: string | null;
  package_name?: string | null;
  package_version?: string | null;
  package_type?: string | null;
  analysis_result?: string | null;
  reason?: string | null;
  fix_version?: string | null;
  product_status?: string | null;
  confidence_level?: string | null;
  fix_status?: string | null;
  analysis_timestamp?: string | null;
  version_comparison?: string | null;
  all_fixed_versions?: string[] | null;
  version_comparisons?: unknown;
  partner_validation?: unknown;
  partner_stream?: unknown;
  best_match_stream?: unknown;
  detailed_reasoning?: unknown;
}

export interface SeverityReportDocument extends ReportMetrics {
  allRecords: SeverityReportRecord[];
}

export interface CvssReportDocument extends ReportMetrics {
  allRecords: CvssReportRecord[];
}

export interface RhsaReportDocument extends ReportMetrics {
  allRecords: RhsaReportRecord[];
}

export interface PackageReportDocument extends ReportMetrics {
  allRecords: PackageReportRecord[];
}

export interface AffectednessReportDocument extends ReportMetrics {
  results: AffectednessReportRecord[];
  analysis_timestamp?: string | null;
  summary?: string | null;
}

export interface ReportSummaryDocument {
  input?: string | null;
  generatedAt?: string | null;
  scores: Partial<Record<AnalysisName, ReportMetrics | null>>;
}

export interface ReportDocuments {
  summary: ReportSummaryDocument;
  severity: SeverityReportDocument;
  cvss: CvssReportDocument;
  rhsa: RhsaReportDocument;
  affectedness: AffectednessReportDocument;
  package: PackageReportDocument;
}

export type ReportDocumentName = keyof ReportDocuments;
export type AnalysisName = Exclude<ReportDocumentName, "summary">;
export type ReportRow = Record<string, unknown>;

export interface ReportColumn {
  field: string;
  label: string;
  kind?: "comparison" | "status" | "severity" | "analyses";
  statusField?: string;
}
