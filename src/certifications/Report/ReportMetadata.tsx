import {
  DescriptionList,
  DescriptionListGroup,
  DescriptionListTerm,
  DescriptionListDescription,
} from "@patternfly/react-core";
import { ReportTimestamp } from "certifications/Report/ReportStates";
import type { VulnerabilityScanReport } from "certifications/reportTypes";

export function ReportMetadata({
  report,
}: {
  report: VulnerabilityScanReport | null;
}) {
  if (report === null) {
    return null;
  }

  const fields = [
    { label: "Report ID", value: report.id },
    { label: "Scan ID", value: report.scan_id },
    {
      label: "Created at",
      value: <ReportTimestamp value={report.created_at} />,
    },
    {
      label: "Updated at",
      value: <ReportTimestamp value={report.updated_at} />,
    },
  ];
  return (
    <DescriptionList
      isHorizontal
      isCompact
      className="certifications-report-metadata"
    >
      {fields.map(({ label, value }) => (
        <DescriptionListGroup key={label}>
          <DescriptionListTerm>{label}</DescriptionListTerm>
          <DescriptionListDescription>{value}</DescriptionListDescription>
        </DescriptionListGroup>
      ))}
    </DescriptionList>
  );
}
