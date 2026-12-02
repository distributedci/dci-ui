import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Button,
  Content,
  PageSection,
  Pagination,
  PaginationVariant,
  Spinner,
  Tabs,
  Tab,
  TabTitleText,
} from "@patternfly/react-core";
import { Breadcrumb, EmptyState } from "ui";
import ConfirmDeleteModal from "ui/ConfirmDeleteModal";
import { useDebouncedValue } from "hooks/useDebouncedValue";
import { useTitle } from "hooks/useTitle";
import {
  parseScanFilters,
  scanFiltersToSearchParams,
  validateScanFilters,
} from "./scanFilters";
import {
  useArchiveVulnerabilityScanMutation,
  useListVulnerabilityScansQuery,
} from "./vulnerabilityScansApi";
import ScansToolbar from "./ScansToolbar";
import ScansTable from "./ScansTable";
import ScanDetailsModal from "./ScanDetailsModal";
import type { ScanFilters, VulnerabilityScan } from "./types";
import "./certifications.css";

export default function CertificationPage() {
  useTitle("DCI > Certification");
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseScanFilters(searchParams);
  const search = useDebouncedValue(filters.search);
  const hasErrors = Object.keys(validateScanFilters(filters)).length > 0;
  const isSearchPending = search !== filters.search;
  const {
    currentData: data,
    isFetching,
    isError,
    refetch,
  } = useListVulnerabilityScansQuery(filters, {
    skip: hasErrors || isSearchPending,
  });
  const [scanToArchive, setScanToArchive] =
    useState<VulnerabilityScan | null>(null);
  const [scanToView, setScanToView] = useState<VulnerabilityScan | null>(null);
  const [archiveScan, { isLoading: isArchiving }] =
    useArchiveVulnerabilityScanMutation();
  const updateFilters = useCallback(
    (changes: Partial<ScanFilters>, replace = false) => {
      setSearchParams(
        (previous) =>
          scanFiltersToSearchParams({
            ...parseScanFilters(previous),
            ...changes,
          }),
        { replace },
      );
    },
    [setSearchParams],
  );
  const clearFilters = () =>
    updateFilters({
      search: "",
      createdFrom: "",
      createdTo: "",
      offset: 0,
    });
  const count = data?._meta.count;

  useEffect(() => {
    if (
      !hasErrors &&
      !isSearchPending &&
      !isFetching &&
      !isError &&
      count !== undefined &&
      filters.offset > 0 &&
      filters.offset >= count
    ) {
      updateFilters(
        {
          offset:
            Math.max(0, Math.ceil(count / filters.limit) - 1) * filters.limit,
        },
        true,
      );
    }
  }, [
    count,
    filters.offset,
    filters.limit,
    hasErrors,
    isSearchPending,
    isFetching,
    isError,
    updateFilters,
  ]);

  const isFiltered = Boolean(
    filters.search || filters.createdFrom || filters.createdTo,
  );
  return (
    <PageSection>
      <Breadcrumb
        links={[{ to: "/", title: "DCI" }, { title: "Certification" }]}
      />
      <Content component="h1">Certification</Content>
      <Content component="p">
        Manage and view certifications for your partner.
      </Content>
      <Tabs
        activeKey="vulnerabilities"
        aria-label="Certification types"
        className="pf-v6-u-mt-lg"
      >
        <Tab
          eventKey="vulnerabilities"
          title={<TabTitleText>Vulnerability Scanner</TabTitleText>}
        >
          <ScansToolbar
            filters={filters}
            onChange={updateFilters}
            onClear={clearFilters}
          />
          <div aria-busy={isFetching || isSearchPending}>
            {hasErrors ? (
              <EmptyState
                title="Update the filters"
                info="Correct the fields above to search vulnerability scans."
              />
            ) : isSearchPending || isFetching ? (
              <div
                className="certifications-loading"
                role="status"
                aria-label="Loading vulnerability scans"
              >
                <Spinner size="lg" aria-label="Loading" />
              </div>
            ) : isError ? (
              <EmptyState
                title="Unable to load vulnerability scans"
                info="Please try again."
                action={<Button onClick={() => void refetch()}>Retry</Button>}
              />
            ) : !data || data.vulnerability_scans.length === 0 ? (
              <EmptyState
                title={
                  isFiltered
                    ? "No matching vulnerability scans"
                    : "No vulnerability scans"
                }
                info={
                  isFiltered
                    ? "Clear the filters or try another search."
                    : "There are no vulnerability scans available for the current team."
                }
                action={
                  isFiltered ? (
                    <Button variant="link" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ConfirmDeleteModal
                title="Archive vulnerability scan?"
                message={`Archive ${scanToArchive?.name || "this scan"} for ${scanToArchive?.certification_id || "this certification"}? It will no longer appear in this list.`}
                okButton="Archive"
                cancelButton="Cancel"
                onOk={() => {
                  if (scanToArchive && !isArchiving) {
                    void archiveScan(scanToArchive);
                  }
                }}
              >
                {(open) => (
                  <ScansTable
                    scans={data.vulnerability_scans}
                    filters={filters}
                    onSort={(sort) => updateFilters({ sort, offset: 0 })}
                    onDetails={setScanToView}
                    onArchive={(scan) => {
                      setScanToArchive(scan);
                      open();
                    }}
                    isArchiving={isArchiving}
                  />
                )}
              </ConfirmDeleteModal>
            )}
          </div>
          {!hasErrors &&
            !isSearchPending &&
            !isError &&
            count !== undefined &&
            count > 0 && (
              <Pagination
                className="pf-v6-u-mt-md"
                variant={PaginationVariant.bottom}
                itemCount={count}
                perPage={filters.limit}
                page={Math.floor(filters.offset / filters.limit) + 1}
                perPageOptions={[10, 20, 50, 100].map((value) => ({
                  title: String(value),
                  value,
                }))}
                onSetPage={(_, page) =>
                  updateFilters({ offset: (page - 1) * filters.limit })
                }
                onPerPageSelect={(_, limit) =>
                  updateFilters({ limit, offset: 0 })
                }
                isDisabled={isFetching}
              />
            )}
        </Tab>
      </Tabs>
      {scanToView && (
        <ScanDetailsModal
          key={scanToView.id}
          scan={scanToView}
          onClose={() => setScanToView(null)}
        />
      )}
    </PageSection>
  );
}
