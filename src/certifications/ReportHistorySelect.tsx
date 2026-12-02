import {
  Button,
  FormGroup,
  FormHelperText,
  FormSelect,
  FormSelectOption,
  HelperText,
  HelperTextItem,
} from "@patternfly/react-core";
import { formatDate } from "services/date";
import type { VulnerabilityScanReport } from "./reportTypes";

interface ReportHistorySelectProps {
  reports: VulnerabilityScanReport[];
  selected?: VulnerabilityScanReport;
  hasMore: boolean;
  isLoading: boolean;
  hasError: boolean;
  onSelect: (id: string) => void;
  onLoadMore: () => void;
}

export default function ReportHistorySelect({
  reports,
  selected,
  hasMore,
  isLoading,
  hasError,
  onSelect,
  onLoadMore,
}: ReportHistorySelectProps) {
  const options = new Map(reports.map((report) => [report.id, report]));
  if (selected) options.set(selected.id, selected);
  const ordered = [...options.values()].sort((a, b) =>
    b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );
  return (
    <div className="certifications-report-history">
      <FormGroup label="Report history" fieldId="scan-report-history">
        <FormSelect
          id="scan-report-history"
          aria-label="Select a report from history"
          aria-describedby="scan-report-history-help"
          value={selected?.id ?? ""}
          isDisabled={!ordered.length}
          onChange={(_, value) => onSelect(value)}
        >
          {!selected && (
            <FormSelectOption
              value=""
              label="Select a report from history"
              isDisabled
            />
          )}
          {ordered.map((report) => (
            <FormSelectOption
              key={report.id}
              value={report.id}
              label={`${formatDate(report.created_at)} (UTC) · ${report.id}`}
            />
          ))}
        </FormSelect>
        <FormHelperText>
          <HelperText>
            <HelperTextItem id="scan-report-history-help">
              Select a report by date to view its results.
            </HelperTextItem>
          </HelperText>
        </FormHelperText>
      </FormGroup>
      {(hasMore || hasError) && (
        <Button
          variant="link"
          isLoading={isLoading}
          isDisabled={isLoading}
          onClick={onLoadMore}
        >
          {hasError ? "Retry loading history" : "Load older reports"}
        </Button>
      )}
    </div>
  );
}
