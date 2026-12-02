export interface VulnerabilityScan {
  id: string;
  team_id: string;
  certification_id: string;
  name: string;
  state: "active" | "archived" | "inactive";
  created_at: string;
  updated_at: string;
  results_id: string;
}

export interface VulnerabilityScansResponse {
  vulnerability_scans: VulnerabilityScan[];
  _meta: { count: number };
}

export interface VulnerabilityScanResult {
  snyk_id: string;
  cve_id: string;
  package: string;
  package_version: string;
  rh_severity: string;
  rh_cvss: string;
  container: string;
  container_tag: string;
  advisory: string;
}

export const scanSortFields = [
  "certification_id",
  "created_at",
  "updated_at",
] as const;

export type ScanSortField = (typeof scanSortFields)[number];
export type ScanSort = ScanSortField | `-${ScanSortField}`;

export interface ScanFilters {
  search: string;
  createdFrom: string;
  createdTo: string;
  limit: number;
  offset: number;
  sort: ScanSort;
}

export type ResultsFormat = "csv" | "json";
