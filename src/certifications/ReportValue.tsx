import {
  CodeBlock,
  CodeBlockCode,
  Label,
  type LabelProps,
} from "@patternfly/react-core";
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  MinusCircleIcon,
} from "@patternfly/react-icons";
import { ReportAnalysisLabel } from "./Report/ReportAnalysis";
import { analysisNames } from "./reportDocuments";
import type { ReportColumn, ReportRow } from "./reportTypes";

const statuses = new Map<string, { text: string; color: LabelProps["color"] }>([
  ["pass", { text: "Pass", color: "green" }],
  ["fail", { text: "Fail", color: "red" }],
  ["match", { text: "Match", color: "green" }],
  ["mismatch", { text: "Mismatch", color: "red" }],
  ["valid", { text: "Valid", color: "green" }],
  ["yes", { text: "Yes", color: "green" }],
  ["no", { text: "No", color: "red" }],
  ["needs_review", { text: "Needs review", color: "orange" }],
  ["missing_data", { text: "Missing data", color: "orange" }],
  ["severity_mismatch", { text: "Severity mismatch", color: "red" }],
  ["cvss_mismatch", { text: "CVSS mismatch", color: "red" }],
  ["vex_data_missing", { text: "Excluded: VEX data missing", color: "grey" }],
  ["rhsa_not_provided", { text: "RHSA not provided", color: "orange" }],
  ["no_vex_data", { text: "No VEX data", color: "orange" }],
  ["n/a", { text: "N/A", color: "grey" }],
]);

const severityColors = new Map<string, LabelProps["color"]>([
  ["critical", "red"],
  ["important", "orange"],
  ["high", "orange"],
  ["moderate", "yellow"],
  ["low", "blue"],
]);

function statusKey(value: unknown) {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/\s+/g, "_")
    : "";
}

function StatusLabel({
  status,
}: {
  status: { text: string; color: LabelProps["color"] };
}) {
  const Icon =
    status.color === "green"
      ? CheckCircleIcon
      : status.color === "red"
        ? ExclamationCircleIcon
        : status.color === "orange"
          ? ExclamationTriangleIcon
          : MinusCircleIcon;
  return (
    <Label isCompact color={status.color} icon={<Icon aria-hidden="true" />}>
      {status.text}
    </Label>
  );
}

export default function ReportValue({
  value,
  column,
  row,
}: {
  value: unknown;
  column?: ReportColumn;
  row?: ReportRow;
}) {
  if (column?.kind === "comparison") {
    const reason = statusKey(column.statusField && row?.[column.statusField]);
    if (
      ["needs_review", "missing_data", "vex_data_missing", "no_vex_data"].includes(reason)
    ) {
      return <StatusLabel status={statuses.get(reason)!} />;
    }
    if (typeof value === "boolean") {
      return <StatusLabel status={statuses.get(value ? "match" : "mismatch")!} />;
    }
  }
  if (value == null || (typeof value === "string" && !value.trim())) {
    return <>—</>;
  }
  if (column?.kind === "analyses" && Array.isArray(value)) {
    const names = analysisNames.filter((name) => value.includes(name));
    return names.length ? (
      <span className="certifications-report-analysis-labels">
        {names.map((name) => (
          <ReportAnalysisLabel key={name} name={name} />
        ))}
      </span>
    ) : (
      <>—</>
    );
  }
  if (column?.kind === "status") {
    const status = statuses.get(statusKey(value));
    if (status) return <StatusLabel status={status} />;
  }
  if (column?.kind === "severity" && typeof value === "string") {
    return (
      <Label
        isCompact
        color={severityColors.get(value.trim().toLowerCase()) ?? "grey"}
      >
        {value}
      </Label>
    );
  }
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  if (typeof value === "string" || typeof value === "number") {
    return <>{String(value)}</>;
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return <>{value.length ? value.join(", ") : "—"}</>;
  }
  let text: string;
  try {
    text = JSON.stringify(value, null, 2) ?? "—";
  } catch {
    text = "This value cannot be displayed.";
  }
  return (
    <CodeBlock>
      <CodeBlockCode>{text}</CodeBlockCode>
    </CodeBlock>
  );
}
