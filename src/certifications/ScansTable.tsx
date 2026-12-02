import type { ComponentProps } from "react";
import {
  ActionList,
  ActionListGroup,
  ActionListItem,
  Button,
  Tooltip,
} from "@patternfly/react-core";
import {
  ArchiveIcon,
  ChartBarIcon,
  EyeIcon,
  FileAltIcon,
} from "@patternfly/react-icons";
import {
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  type ThProps,
} from "@patternfly/react-table";
import { DateTime } from "luxon";
import { Link, useLocation } from "react-router";
import { useAuth } from "auth/authSelectors";
import { formatDate } from "services/date";
import { useDownloadVulnerabilityScanMutation } from "./vulnerabilityScansApi";
import { scanReportsUrl } from "./scanUrls";
import type {
  ScanFilters,
  ScanSort,
  ScanSortField,
  VulnerabilityScan,
} from "./types";

function ScanDownload({ scan }: { scan: VulnerabilityScan }) {
  const [download, { isLoading }] = useDownloadVulnerabilityScanMutation();
  return (
    <Button
      variant="link"
      isInline
      icon={<FileAltIcon />}
      isLoading={isLoading}
      isDisabled={isLoading}
      aria-label={`Download CSV for ${scan.certification_id}: ${scan.name}`}
      onClick={() => void download({ scan, format: "csv" })}
      className="certifications-file"
    >
      {scan.name}
    </Button>
  );
}

function ScanReportLink({
  href,
  ...props
}: ComponentProps<"a"> & { href: string }) {
  const location = useLocation();
  return (
    <Link
      {...props}
      to={href}
      state={{ certificationListUrl: `${location.pathname}${location.search}` }}
    />
  );
}

function ScanActions({
  scan,
  disabledReason,
  isArchiving,
  onDetails,
  onArchive,
}: {
  scan: VulnerabilityScan;
  disabledReason?: string;
  isArchiving: boolean;
  onDetails: (scan: VulnerabilityScan) => void;
  onArchive: (scan: VulnerabilityScan) => void;
}) {
  const button = (
    <Button
      variant="link"
      isDanger
      icon={<ArchiveIcon />}
      aria-label={`Archive ${scan.certification_id}: ${scan.name}`}
      isAriaDisabled={Boolean(disabledReason)}
      isDisabled={isArchiving}
      onClick={() => {
        if (!disabledReason && !isArchiving) onArchive(scan);
      }}
    >
      Archive
    </Button>
  );

  return (
    <ActionList className="pf-v6-u-flex-wrap">
      <ActionListGroup className="pf-v6-u-flex-wrap">
        <ActionListItem>
          <Button
            component={ScanReportLink}
            href={scanReportsUrl(scan)}
            variant="secondary"
            icon={<ChartBarIcon />}
            aria-label={`View report for ${scan.certification_id}: ${scan.name}`}
          >
            Report
          </Button>
        </ActionListItem>
        <ActionListItem>
          <Button
            variant="tertiary"
            icon={<EyeIcon />}
            aria-label={`View details for ${scan.certification_id}: ${scan.name}`}
            onClick={() => onDetails(scan)}
          >
            Details
          </Button>
        </ActionListItem>
      </ActionListGroup>
      <ActionListGroup>
        <ActionListItem>
          {disabledReason ? (
            <Tooltip content={disabledReason}>{button}</Tooltip>
          ) : (
            button
          )}
        </ActionListItem>
      </ActionListGroup>
    </ActionList>
  );
}

interface ScansTableProps {
  scans: VulnerabilityScan[];
  filters: ScanFilters;
  onSort: (sort: ScanSort) => void;
  onDetails: (scan: VulnerabilityScan) => void;
  onArchive: (scan: VulnerabilityScan) => void;
  isArchiving: boolean;
}

export default function ScansTable({
  scans,
  filters,
  onSort,
  onDetails,
  onArchive,
  isArchiving,
}: ScansTableProps) {
  const { currentUser } = useAuth();
  const sortFields: Record<number, ScanSortField> = {
    0: "certification_id",
    2: "created_at",
    3: "updated_at",
  };
  const activeSortIndex = Object.entries(sortFields).find(
    ([, field]) => filters.sort.replace(/^-/, "") === field,
  )?.[0];
  const sort = (columnIndex: number): ThProps["sort"] => ({
    columnIndex,
    sortBy: {
      index: Number(activeSortIndex),
      direction: filters.sort.startsWith("-") ? "desc" : "asc",
    },
    onSort: (_event, index, direction) => {
      onSort(
        `${direction === "desc" ? "-" : ""}${sortFields[index]}` as ScanSort,
      );
    },
  });
  return (
    <Table
      aria-label="Vulnerability scans"
      variant="compact"
      className="certifications-table"
    >
      <Thead>
        <Tr>
          <Th sort={sort(0)}>ID</Th>
          <Th>Input file (CSV)</Th>
          <Th sort={sort(2)}>Created at</Th>
          <Th sort={sort(3)}>Updated at</Th>
          <Th>Actions</Th>
        </Tr>
      </Thead>
      <Tbody>
        {scans.map((scan) => {
          const isInTeam = currentUser?.team?.id === scan.team_id;
          const disabledReason = currentUser?.isReadOnly
            ? "Archiving is unavailable with read-only access."
            : !currentUser || (!currentUser.hasEPMRole && !isInTeam)
              ? "Select the scan's team to archive it."
              : undefined;
          return (
            <Tr key={scan.id}>
              <Td dataLabel="ID">{scan.certification_id}</Td>
              <Td dataLabel="Input file (CSV)">
                <ScanDownload scan={scan} />
              </Td>
              <Td dataLabel="Created at">
                <time
                  dateTime={scan.created_at}
                  title={`${scan.created_at} (UTC)`}
                >
                  {formatDate(scan.created_at, DateTime.DATETIME_MED)}
                </time>
              </Td>
              <Td dataLabel="Updated at">
                <time
                  dateTime={scan.updated_at}
                  title={`${scan.updated_at} (UTC)`}
                >
                  {formatDate(scan.updated_at, DateTime.DATETIME_MED)}
                </time>
              </Td>
              <Td dataLabel="Actions" isActionCell>
                <ScanActions
                  scan={scan}
                  disabledReason={disabledReason}
                  isArchiving={isArchiving}
                  onDetails={onDetails}
                  onArchive={onArchive}
                />
              </Td>
            </Tr>
          );
        })}
      </Tbody>
    </Table>
  );
}
