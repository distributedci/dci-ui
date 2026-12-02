import { useMemo, useState } from "react";
import {
  Button,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Pagination,
  PaginationVariant,
  SearchInput,
  Spinner,
  type LabelProps,
} from "@patternfly/react-core";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { EmptyState } from "ui";
import { useGetVulnerabilityScanResultsQuery } from "./vulnerabilityScansApi";
import type { VulnerabilityScan, VulnerabilityScanResult } from "./types";

const columns: { field: keyof VulnerabilityScanResult; label: string }[] = [
  { field: "cve_id", label: "CVE ID" },
  { field: "snyk_id", label: "Snyk ID" },
  { field: "package", label: "Package" },
  { field: "package_version", label: "Package version" },
  { field: "rh_severity", label: "Red Hat severity" },
  { field: "rh_cvss", label: "Red Hat CVSS" },
  { field: "container", label: "Container" },
  { field: "container_tag", label: "Container tag" },
  { field: "advisory", label: "Advisory" },
];

const severityColors: Record<string, LabelProps["color"]> = {
  critical: "red",
  important: "orange",
  moderate: "yellow",
  low: "blue",
};

function ScanResultsTable({ results }: { results: VulnerabilityScanResult[] }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const matchingRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? results.filter((result) =>
          columns.some(({ field }) => result[field].toLowerCase().includes(term)),
        )
      : results;
  }, [results, search]);
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(matchingRows.length / perPage)),
  );
  const offset = (currentPage - 1) * perPage;

  if (results.length === 0) {
    return (
      <EmptyState
        title="No entries in this CSV"
        info="The file contains column headers but no data rows."
      />
    );
  }

  return (
    <>
      <div
        className="certifications-details-toolbar"
        role="search"
        aria-label="Filter CSV details"
      >
        <SearchInput
          aria-label="Search CSV content"
          placeholder="Search CSV content..."
          value={search}
          onChange={(_, value) => {
            setSearch(value);
            setPage(1);
          }}
          onClear={() => {
            setSearch("");
            setPage(1);
          }}
        />
      </div>
      {matchingRows.length === 0 ? (
        <EmptyState
          title="No matching entries"
          info="Try another search or clear the search field."
          action={
            <Button variant="link" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <>
          <div
            className="certifications-results-scroll"
            role="region"
            aria-label="CSV content"
            tabIndex={0}
          >
            <Table
              aria-label="Vulnerability scan CSV details"
              variant="compact"
              gridBreakPoint="grid-md"
              className="certifications-results-table"
            >
              <Thead>
                <Tr>
                  {columns.map(({ field, label }) => (
                    <Th key={field}>{label}</Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {matchingRows
                  .slice(offset, offset + perPage)
                  .map((row, index) => (
                    <Tr key={offset + index}>
                      {columns.map(({ field, label }) => (
                        <Td key={field} dataLabel={label}>
                          {field === "rh_severity" && row[field].trim() ? (
                            <Label
                              isCompact
                              color={
                                severityColors[row[field].trim().toLowerCase()] ??
                                "grey"
                              }
                            >
                              {row[field]}
                            </Label>
                          ) : (
                            row[field] || "—"
                          )}
                        </Td>
                      ))}
                    </Tr>
                  ))}
              </Tbody>
            </Table>
          </div>
          <Pagination
            className="pf-v6-u-mt-md"
            variant={PaginationVariant.bottom}
            itemCount={matchingRows.length}
            perPage={perPage}
            page={currentPage}
            perPageOptions={[10, 20, 50, 100].map((value) => ({
              title: String(value),
              value,
            }))}
            onSetPage={(_, nextPage) => setPage(nextPage)}
            onPerPageSelect={(_, nextPerPage) => {
              setPerPage(nextPerPage);
              setPage(1);
            }}
          />
        </>
      )}
    </>
  );
}

interface ScanDetailsModalProps {
  scan: VulnerabilityScan;
  onClose: () => void;
}

export default function ScanDetailsModal({ scan, onClose }: ScanDetailsModalProps) {
  const { data, isFetching, isError, refetch } =
    useGetVulnerabilityScanResultsQuery({
      id: scan.id,
      certification_id: scan.certification_id,
    });

  return (
    <Modal
      id="vulnerability-scan-details"
      aria-label={`CSV details for ${scan.certification_id}: ${scan.name}`}
      isOpen
      onClose={onClose}
      variant="large"
      width="95vw"
    >
      <ModalHeader
        title="CSV details"
        description={`${scan.name} · Certification ${scan.certification_id}`}
      />
      <ModalBody>
        <div aria-busy={isFetching}>
          {isFetching ? (
            <div
              className="certifications-loading"
              role="status"
              aria-label="Loading CSV details"
            >
              <Spinner size="lg" aria-label="Loading" />
            </div>
          ) : isError || !data ? (
            <EmptyState
              title="Unable to load CSV details"
              info="Please try again."
              action={<Button onClick={() => void refetch()}>Retry</Button>}
            />
          ) : (
            <ScanResultsTable results={data} />
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
}
