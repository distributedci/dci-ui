import { useCallback } from "react";
import { useSearchParams } from "react-router";

export interface AdminListParams {
  limit: number;
  offset: number;
  filter: string;
}

export function createListSearch(
  { limit, offset, filter }: AdminListParams,
  filterName: "repository_id" | "remoteci_id",
) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    sort: "-created_at,-id",
  });
  if (filter) params.set("where", `${filterName}:${filter}`);
  return `?${params}`;
}

export function useAdminListParams(filterName: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedLimit = Number(searchParams.get("limit") ?? 20);
  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 200)
      : 20;
  const requestedOffset = Number(searchParams.get("offset") ?? 0);
  const offset =
    Number.isSafeInteger(requestedOffset) && requestedOffset >= 0
      ? Math.floor(requestedOffset / limit) * limit
      : 0;
  const filter = searchParams.get(filterName) ?? "";

  const setPage = useCallback(
    (page: number) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("offset", String(Math.max(0, (page - 1) * limit)));
          return next;
        },
        { replace: true },
      );
    },
    [limit, setSearchParams],
  );

  return {
    params: { limit, offset, filter },
    setPage,
    setFilter: (value: string) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set(filterName, value);
          else next.delete(filterName);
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
