import { useCallback } from "react";
import { useSearchParams } from "react-router";
import {
  createSearchFromFilters,
  pageAndLimitToOffset,
  parseFiltersFromSearch,
} from "./filters";

export type AdminFilterName = "organization_name" | "name" | "remoteci_id";
export type AdminFilters = Partial<Record<AdminFilterName, string>>;
export interface AdminListParams {
  limit: number;
  offset: number;
  filters: AdminFilters;
}
const filterNames: AdminFilterName[] = [
  "organization_name",
  "name",
  "remoteci_id",
];

export function createListSearch({ limit, offset, filters }: AdminListParams) {
  return createSearchFromFilters(
    {
      limit,
      offset,
      sort: "-created_at,-id",
      state: null,
      ...Object.fromEntries(
        filterNames.map((name) => [name, filters[name] || null]),
      ),
    },
    { encodeValues: true },
  );
}

export function parseAdminListParams(
  search: string,
  names: readonly AdminFilterName[],
): AdminListParams {
  const parsed = parseFiltersFromSearch(search, { state: null });
  const searchParams = new URLSearchParams(search);
  const requestedLimit = Number(searchParams.get("limit") ?? parsed.limit);
  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 200)
      : 20;
  const requestedOffset = Number(searchParams.get("offset") ?? parsed.offset);
  const offset =
    Number.isSafeInteger(requestedOffset) && requestedOffset >= 0
      ? Math.floor(requestedOffset / limit) * limit
      : 0;
  return {
    limit,
    offset,
    filters: Object.fromEntries(
      names.map((name) => [
        name,
        typeof parsed[name] === "string" ? parsed[name] : "",
      ]),
    ),
  };
}

export function useAdminListParams(names: readonly AdminFilterName[]) {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = parseAdminListParams(searchParams.toString(), names);
  const { limit } = params;
  const setPage = useCallback(
    (page: number) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("offset", String(pageAndLimitToOffset(page, limit)));
          return next;
        },
        { replace: true },
      );
    },
    [limit, setSearchParams],
  );
  return {
    params,
    setPage,
    setFilters: (filters: AdminFilters) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          // Read old direct filter URLs, but write the standard `where` format.
          filterNames.forEach((name) => next.delete(name));
          const where = new URLSearchParams(
            createListSearch({ ...params, filters }),
          ).get("where");
          if (where) next.set("where", where);
          else next.delete("where");
          next.set("offset", "0");
          return next;
        },
        { replace: true },
      );
    },
    setPerPage: (value: number) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("limit", String(value));
          next.set("offset", "0");
          return next;
        },
        { replace: true },
      );
    },
  };
}
