import { DateTime } from "luxon";
import { scanSortFields, type ScanFilters, type ScanSort } from "./types";

export const defaultScanFilters: ScanFilters = {
  search: "",
  createdFrom: "",
  createdTo: "",
  limit: 20,
  offset: 0,
  sort: "-created_at",
};

function parseInteger(value: string | null, fallback: number, min: number) {
  if (value === null || !/^\d+$/.test(value)) return fallback;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= min ? number : fallback;
}

export function parseScanFilters(params: URLSearchParams): ScanFilters {
  const limit = Math.min(parseInteger(params.get("limit"), 20, 1), 200);
  const offset = parseInteger(params.get("offset"), 0, 0);
  const sort = params.get("sort") || defaultScanFilters.sort;
  const validSort = scanSortFields.some(
    (field) => sort === field || sort === `-${field}`,
  );
  return {
    search: params.get("search") || "",
    createdFrom: params.get("createdFrom") || "",
    createdTo: params.get("createdTo") || "",
    limit,
    offset: Math.floor(offset / limit) * limit,
    sort: validSort ? (sort as ScanSort) : defaultScanFilters.sort,
  };
}

export function scanFiltersToSearchParams(filters: ScanFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== defaultScanFilters[key as keyof ScanFilters]) {
      params.set(key, String(value));
    }
  }
  return params;
}

function isValidDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    DateTime.fromISO(value, { zone: "utc" }).isValid
  );
}

export function validateScanFilters(filters: ScanFilters) {
  const errors: Partial<
    Record<"search" | "createdFrom" | "createdTo", string>
  > = {};
  if (!/^[A-Za-z0-9_\- %.:/]*$/.test(filters.search)) {
    errors.search =
      "Use letters without accents, numbers, spaces, or these characters: _ - % . : /";
  }
  if (filters.createdFrom && !isValidDate(filters.createdFrom)) {
    errors.createdFrom = "Enter a valid date in YYYY-MM-DD format.";
  }
  if (filters.createdTo && !isValidDate(filters.createdTo)) {
    errors.createdTo = "Enter a valid date in YYYY-MM-DD format.";
  }
  if (
    !errors.createdFrom &&
    !errors.createdTo &&
    filters.createdFrom &&
    filters.createdTo &&
    filters.createdFrom > filters.createdTo
  ) {
    errors.createdTo = "The end date must be on or after the start date.";
  }
  return errors;
}

export function createScanListParams(filters: ScanFilters) {
  if (Object.keys(validateScanFilters(filters)).length > 0) {
    throw new Error("Invalid vulnerability scan filters");
  }
  const params = new URLSearchParams({
    limit: String(filters.limit),
    offset: String(filters.offset),
    sort: filters.sort,
  });
  const clauses: string[] = [];
  const search = filters.search.trim();
  if (search) {
    clauses.push(`or(ilike(certification_id,%${search}%),ilike(name,%${search}%))`);
  }
  if (filters.createdFrom) {
    clauses.push(`ge(created_at,${filters.createdFrom}T00:00:00)`);
  }
  if (filters.createdTo) {
    const nextDay = DateTime.fromISO(filters.createdTo, { zone: "utc" })
      .plus({ days: 1 })
      .toISODate();
    clauses.push(`lt(created_at,${nextDay}T00:00:00)`);
  }
  if (clauses.length > 0) {
    params.set(
      "query",
      clauses.length === 1 ? clauses[0] : `and(${clauses.join(",")})`,
    );
  }
  return params;
}
