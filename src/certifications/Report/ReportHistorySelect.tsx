import {
  FormGroup,
  FormHelperText,
  FormSelect,
  FormSelectOption,
  HelperText,
  HelperTextItem,
} from "@patternfly/react-core";
import { formatDate } from "services/date";
import type { VulnerabilityScanReport } from "../reportTypes";

interface ReportHistorySelectProps {
  reports: VulnerabilityScanReport[];
  selected?: VulnerabilityScanReport;
  onSelect: (id: string) => void;
}

export default function ReportHistorySelect({
  reports,
  selected,
  onSelect,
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
    </div>
  );
}
