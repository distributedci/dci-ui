import { useEffect } from "react";
import {
  Button,
  Pagination,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
} from "@patternfly/react-core";
import { offsetAndLimitToPage } from "services/filters";
import { EmptyState } from "ui";
import LoadingPageSection from "ui/LoadingPageSection";
import type { useAdminListParams } from "services/adminList";

export default function AdminResourceList({
  list,
  count,
  isLoading,
  isFetching,
  isError,
  onRetry,
  resourceName,
  filter,
  children,
}: {
  list: ReturnType<typeof useAdminListParams>;
  count?: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
  resourceName: string;
  filter: React.ReactNode;
  children: React.ReactNode;
}) {
  const { params, setPage, setPerPage } = list;
  useEffect(() => {
    if (!isFetching && !isError && count !== undefined && params.offset > 0) {
      const lastPage = Math.max(1, Math.ceil(count / params.limit));
      if (params.offset >= count) setPage(lastPage);
    }
  }, [count, isFetching, isError, params.limit, params.offset, setPage]);

  return (
    <>
      <Toolbar>
        <ToolbarContent>
          <ToolbarItem>{filter}</ToolbarItem>
          <ToolbarItem variant="pagination" align={{ default: "alignEnd" }}>
            <Pagination
              titles={{ optionsToggleAriaLabel: "Items per page" }}
              itemCount={count ?? 0}
              perPage={params.limit}
              page={offsetAndLimitToPage(params.offset, params.limit)}
              isDisabled={isFetching}
              onSetPage={(_, page) => setPage(page)}
              onPerPageSelect={(_, perPage) => setPerPage(perPage)}
            />
          </ToolbarItem>
        </ToolbarContent>
      </Toolbar>
      {isLoading || (isFetching && count === undefined) ? (
        <LoadingPageSection />
      ) : isError ? (
        <EmptyState
          title={`Unable to load ${resourceName}`}
          info="Please try again."
          action={<Button onClick={onRetry}>Retry</Button>}
        />
      ) : count === 0 ? (
        <EmptyState
          title={
            Object.values(params.filters).some(Boolean)
              ? `No ${resourceName} match your filter`
              : `There are no ${resourceName}`
          }
          info={
            Object.values(params.filters).some(Boolean)
              ? "Update or clear the filter to see more results."
              : "Use the create button to add one."
          }
        />
      ) : (
        <div aria-busy={isFetching}>{children}</div>
      )}
    </>
  );
}
