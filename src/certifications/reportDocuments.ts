import type {
  AnalysisName,
  ReportColumn,
  ReportDocumentName,
  ReportMetrics,
  ReportRow,
  ReportSummaryDocument,
} from "./reportTypes";

export const analysisNames: AnalysisName[] = [
  "severity",
  "cvss",
  "rhsa",
  "affectedness",
  "package",
];

const commonColumns: ReportColumn[] = [
  { field: "cveId", label: "CVE" },
  { field: "packageName", label: "Package" },
  { field: "version", label: "Version" },
];

interface AnalysisConfiguration {
  title: string;
  rowsField: "allRecords" | "results";
  columns: ReportColumn[];
}

export const reportAnalyses: Record<AnalysisName, AnalysisConfiguration> = {
  severity: {
    title: "Severity",
    rowsField: "allRecords",
    columns: [
      ...commonColumns,
      { field: "partnerSeverity", label: "Partner severity", kind: "severity" },
      { field: "redHatSeverity", label: "Red Hat severity", kind: "severity" },
      {
        field: "severityMatch",
        label: "Comparison",
        kind: "comparison",
        statusField: "severityMismatchType",
      },
      { field: "severityMismatchType", label: "Reason", kind: "status" },
    ],
  },
  cvss: {
    title: "CVSS",
    rowsField: "allRecords",
    columns: [
      ...commonColumns,
      { field: "partnerCvss", label: "Partner CVSS" },
      { field: "redhatCvss", label: "Red Hat CVSS" },
      { field: "redhatBaseScore", label: "Red Hat base score" },
      {
        field: "cvssMatch",
        label: "Comparison",
        kind: "comparison",
        statusField: "cvssMismatchType",
      },
      { field: "cvssMismatchType", label: "Reason", kind: "status" },
    ],
  },
  rhsa: {
    title: "RHSA",
    rowsField: "allRecords",
    columns: [
      ...commonColumns,
      { field: "advisory", label: "Partner advisory" },
      { field: "correctRhsa", label: "Expected advisory" },
      {
        field: "rhsaMatch",
        label: "Comparison",
        kind: "comparison",
        statusField: "rhsaMatchStatus",
      },
      { field: "rhsaMatchStatus", label: "Status", kind: "status" },
    ],
  },
  affectedness: {
    title: "Affectedness",
    rowsField: "results",
    columns: [
      { field: "cve_id", label: "CVE" },
      { field: "package_name", label: "Package" },
      { field: "package_version", label: "Version" },
      { field: "analysis_result", label: "Result", kind: "status" },
      { field: "reason", label: "Reason" },
      { field: "fix_version", label: "Fixed version" },
      { field: "product_status", label: "Product status" },
      { field: "confidence_level", label: "Confidence" },
    ],
  },
  package: {
    title: "Package",
    rowsField: "allRecords",
    columns: [
      { field: "cveId", label: "CVE" },
      { field: "partnerPackage", label: "Partner package" },
      { field: "partnerVersion", label: "Partner version" },
      { field: "redhatPackage", label: "Red Hat package" },
      { field: "redhatVersion", label: "Red Hat version" },
      { field: "packagePresent", label: "Present", kind: "status" },
      { field: "versionMatch", label: "Version comparison", kind: "status" },
      { field: "manifestImage", label: "Image" },
      { field: "manifestTag", label: "Tag" },
    ],
  },
};

export const affectednessDetails = [
  { field: "package_type", label: "Package type" },
  { field: "fix_status", label: "Fix status" },
  { field: "analysis_timestamp", label: "Analyzed at (UTC)" },
  { field: "version_comparison", label: "Version comparison" },
  { field: "all_fixed_versions", label: "All fixed versions" },
  { field: "version_comparisons", label: "Version comparisons" },
  { field: "partner_validation", label: "Partner validation" },
  { field: "partner_stream", label: "Partner stream" },
  { field: "best_match_stream", label: "Best matching stream" },
  { field: "detailed_reasoning", label: "Detailed reasoning" },
];

export const metricDefinitions: {
  field: Exclude<keyof ReportMetrics, "failedCves" | "successRate">;
  label: string;
  percentage?: boolean;
}[] = [
  { field: "totalRecords", label: "Total records" },
  { field: "total_analyzed", label: "Analyzed" },
  { field: "mismatchRate", label: "Mismatch rate", percentage: true },
  { field: "mismatches", label: "Mismatches" },
  { field: "missingDataCount", label: "Missing data" },
  { field: "evaluableRecords", label: "Evaluable" },
  { field: "excludedRecords", label: "Excluded" },
  { field: "rhsaMismatches", label: "RHSA mismatches" },
  { field: "pass_count", label: "Pass" },
  { field: "fail_count", label: "Fail" },
  { field: "needs_review_count", label: "Needs review" },
  { field: "presentCount", label: "Packages present" },
  { field: "matchCount", label: "Versions matching" },
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isReportDocumentName(value: unknown): value is ReportDocumentName {
  return (
    value === "summary" ||
    (typeof value === "string" && Object.hasOwn(reportAnalyses, value))
  );
}

function isReportMetrics(value: unknown): value is ReportMetrics {
  if (!isRecord(value)) return false;
  const fields = ["successRate", ...metricDefinitions.map(({ field }) => field)];
  return (
    fields.every((field) =>
      value[field] == null || (
        typeof value[field] === "number" && Number.isFinite(value[field])
      ),
    ) && (
      value.failedCves == null || (
        Array.isArray(value.failedCves) &&
        value.failedCves.every((cve) => typeof cve === "string")
      )
    )
  );
}

export function readReportSummary(value: unknown): ReportSummaryDocument | null {
  if (!isRecord(value) || !isRecord(value.scores)) return null;
  const scores: ReportSummaryDocument["scores"] = {};
  for (const name of analysisNames) {
    const score = value.scores[name];
    if (score == null) {
      scores[name] = null;
    } else if (isReportMetrics(score)) {
      scores[name] = score;
    } else {
      return null;
    }
  }
  return {
    scores,
    generatedAt: typeof value.generatedAt === "string" ? value.generatedAt : null,
    input: typeof value.input === "string" ? value.input : null,
  };
}

export function readReportAnalysis(
  name: AnalysisName,
  value: unknown,
): {
  metrics: ReportMetrics;
  rows: ReportRow[];
  summary?: string;
  generatedAt?: string;
} | null {
  if (!isRecord(value) || !isReportMetrics(value)) return null;
  const { rowsField, columns } = reportAnalyses[name];
  const rows = value[rowsField];
  if (
    !Array.isArray(rows) ||
    !rows.every((row): row is ReportRow =>
      isRecord(row) && columns.every(({ field }) => {
        const cell = row[field];
        return (
          cell == null ||
          typeof cell === "string" ||
          typeof cell === "boolean" ||
          (typeof cell === "number" && Number.isFinite(cell))
        );
      }),
    )
  ) {
    return null;
  }
  return {
    metrics: value,
    rows,
    summary: typeof value.summary === "string" ? value.summary : undefined,
    generatedAt:
      typeof value.analysis_timestamp === "string"
        ? value.analysis_timestamp
        : undefined,
  };
}

export function reportSearchText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "boolean") {
    return value ? "yes match true" : "no mismatch false";
  }
  if (Array.isArray(value)) return value.map(reportSearchText).join(" ");
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return "";
}
