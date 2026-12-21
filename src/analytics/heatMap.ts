export type HeatMapLabel = {
  id: string;
  display_name: string;
  // ES query fragment selecting the jobs of this label,
  // e.g. "components.id='ocp-1'"
  query?: string;
};

export type HeatMapMatrix = {
  labelsY: HeatMapLabel[];
  labelsX: HeatMapLabel[];
  matrix: number[][];
  maxValue: number;
};

// Build the link to the job stats page selecting the jobs matching the
// global job selection and both labels, keeping the current time range
export function createJobStatsLink(
  y: HeatMapLabel,
  x: HeatMapLabel,
  searchParams: URLSearchParams,
): string | null {
  if (!y.query || !x.query) return null;
  const globalQuery = searchParams.get("query");
  const queries = [globalQuery, y.query, x.query].filter(
    (query): query is string => !!query,
  );
  const params = new URLSearchParams();
  params.set(
    "query",
    `(${queries.map((query) => `(${query})`).join(" and ")})`,
  );
  for (const key of ["range", "after", "before"]) {
    const value = searchParams.get(key);
    if (value) params.set(key, value);
  }
  return `/analytics/job_stats?${params.toString()}`;
}

export function viridisFixedColor(value: number, maxValue: number): string {
  if (value === 0) return "transparent";

  const VIRIDIS_REVERSED: string[] = [
    "rgb(68, 1, 84)",
    "rgb(72, 27, 109)",
    "rgb(70, 50, 126)",
    "rgb(63, 71, 136)",
    "rgb(54, 92, 141)",
    "rgb(46, 110, 142)",
    "rgb(39, 127, 142)",
    "rgb(33, 145, 140)",
    "rgb(31, 161, 135)",
    "rgb(45, 178, 125)",
    "rgb(74, 193, 109)",
    "rgb(115, 208, 86)",
    "rgb(160, 218, 57)",
    "rgb(208, 225, 28)",
  ];

  const ratio = Math.min(Math.max(value / maxValue, 0), 1);
  const index = Math.floor(ratio * (VIRIDIS_REVERSED.length - 1));
  return VIRIDIS_REVERSED[index];
}
