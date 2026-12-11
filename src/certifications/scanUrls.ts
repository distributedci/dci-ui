import type { ReportReference, ScanReference } from "./reportTypes";

export function scanUrl(scan: ScanReference) {
  return `/certifications/${encodeURIComponent(scan.certification_id)}/scans/vulnerabilities/${encodeURIComponent(scan.id)}`;
}

export function scanReportsUrl(scan: ScanReference) {
  return `${scanUrl(scan)}/reports`;
}

export function scanReportUrl(report: ReportReference) {
  return `${scanReportsUrl(report)}/${encodeURIComponent(report.report_id)}`;
}
