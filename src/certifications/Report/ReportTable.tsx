import { Fragment, useMemo, useState } from "react";
import {
  Button,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Pagination,
  PaginationVariant,
  SearchInput,
} from "@patternfly/react-core";
import {
  ExpandableRowContent,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  type ThProps,
} from "@patternfly/react-table";
import { EmptyState } from "ui";
import { affectednessDetails, reportSearchText } from "../reportDocuments";
import ReportValue from "../ReportValue";
import { ReportTimestamp } from "./ReportStates";
import type { ReportColumn, ReportRow } from "../reportTypes";

interface ReportTableProps {
  rows: ReportRow[];
  columns: ReportColumn[];
  label: string;
  expandable?: boolean;
}

export default function ReportTable({
  rows,
  columns,
  label,
  expandable = false,
}: ReportTableProps) {
  const [search, setSearch] = useState("");
  const [sortIndex, setSortIndex] = useState(0);
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(
    () => new Set(),
  );
  const matchingRows = useMemo(() => {
    const term = search.trim().toLowerCase().replace(/_/g, " ");
    const field = columns[sortIndex].field;
    return rows
      .map((row, index) => ({ row, index }))
      .filter(
        ({ row }) =>
          !term ||
          columns.some(({ field: key, statusField }) =>
            `${reportSearchText(row[key])} ${statusField ? reportSearchText(row[statusField]) : ""}`
              .toLowerCase()
              .replace(/_/g, " ")
              .includes(term),
          ),
      )
      .sort((a, b) => {
        const left = a.row[field];
        const right = b.row[field];
        if (left == null || left === "") {
          return right == null || right === "" ? a.index - b.index : 1;
        }
        if (right == null || right === "") return -1;
        const order =
          typeof left === "number" && typeof right === "number"
            ? left - right
            : reportSearchText(left).localeCompare(
                reportSearchText(right),
                undefined,
                { sensitivity: "base", numeric: true },
              );
        return (direction === "asc" ? order : -order) || a.index - b.index;
      });
  }, [rows, columns, search, sortIndex, direction]);
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(matchingRows.length / perPage)),
  );
  const offset = (currentPage - 1) * perPage;
  const columnOffset = expandable ? 1 : 0;
  const sort = (index: number): ThProps["sort"] => ({
    columnIndex: index + columnOffset,
    sortBy: { index: sortIndex + columnOffset, direction },
    onSort: (_, columnIndex, nextDirection) => {
      setSortIndex(columnIndex - columnOffset);
      setDirection(nextDirection);
      setPage(1);
    },
  });

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No entries in this report"
        info="This analysis contains no data rows."
      />
    );
  }

  return (
    <>
      <div
        className="certifications-details-toolbar"
        role="search"
        aria-label={`Filter ${label}`}
      >
        <SearchInput
          aria-label={`Search ${label}`}
          placeholder="Search report..."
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
            <Button
              variant="link"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
            >
              Clear search
            </Button>
          }
        />
      ) : (
        <>
          <Table
            aria-label={label}
            variant="compact"
            gridBreakPoint="grid-md"
            className={
              columns.length > 3
                ? "certifications-report-table certifications-report-table-wide"
                : "certifications-report-table"
            }
          >
            <Thead>
              <Tr>
                {expandable && (
                  <Th
                    className="certifications-report-expand"
                    screenReaderText="Expand analysis details"
                  />
                )}
                {columns.map((column, index) => (
                  <Th key={column.field} sort={sort(index)}>
                    {column.label}
                  </Th>
                ))}
              </Tr>
            </Thead>
            <Tbody>
              {matchingRows
                .slice(offset, offset + perPage)
                .map(({ row, index }) => (
                  <Fragment key={index}>
                    <Tr>
                      {expandable && (
                        <Td
                          expand={{
                            rowIndex: index,
                            isExpanded: expandedRows.has(index),
                            onToggle: () =>
                              setExpandedRows((previous) => {
                                const next = new Set(previous);
                                if (next.has(index)) next.delete(index);
                                else next.add(index);
                                return next;
                              }),
                          }}
                        />
                      )}
                      {columns.map((column) => (
                        <Td key={column.field} dataLabel={column.label}>
                          <ReportValue
                            value={row[column.field]}
                            column={column}
                            row={row}
                          />
                        </Td>
                      ))}
                    </Tr>
                    {expandable && expandedRows.has(index) && (
                      <Tr isExpanded>
                        <Td colSpan={columns.length + 1}>
                          <ExpandableRowContent>
                            <DescriptionList className="certifications-report-details">
                              {affectednessDetails.map(
                                ({ field, label: detailLabel }) => (
                                  <DescriptionListGroup key={field}>
                                    <DescriptionListTerm>
                                      {detailLabel}
                                    </DescriptionListTerm>
                                    <DescriptionListDescription>
                                      {field === "analysis_timestamp" ? (
                                        <ReportTimestamp value={row[field]} />
                                      ) : (
                                        <ReportValue value={row[field]} />
                                      )}
                                    </DescriptionListDescription>
                                  </DescriptionListGroup>
                                ),
                              )}
                            </DescriptionList>
                          </ExpandableRowContent>
                        </Td>
                      </Tr>
                    )}
                  </Fragment>
                ))}
            </Tbody>
          </Table>
          <Pagination
            className="pf-v6-u-mt-md"
            variant={PaginationVariant.bottom}
            itemCount={matchingRows.length}
            page={currentPage}
            perPage={perPage}
            perPageOptions={[10, 20, 50, 100].map((value) => ({
              title: String(value),
              value,
            }))}
            onSetPage={(_, value) => setPage(value)}
            onPerPageSelect={(_, value) => {
              setPerPage(value);
              setPage(1);
            }}
          />
        </>
      )}
    </>
  );
}
