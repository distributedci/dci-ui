import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Label,
  type LabelProps,
} from "@patternfly/react-core";
import {
  analysisNames,
  metricDefinitions,
  readReportAnalysis,
  readReportSummary,
  reportAnalyses,
} from "./reportDocuments";
import { ReportTimestamp, UnsupportedReport } from "./ReportStates";
import { ReportAnalysisIcon } from "./ReportAnalysis";
import ReportTable from "./ReportTable";
import type {
  AnalysisName,
  ReportColumn,
  ReportDocumentName,
  ReportMetrics,
  ReportRow,
  ReportSummaryDocument,
} from "./reportTypes";

const failedCveColumns: ReportColumn[] = [
  { field: "cve", label: "CVE" },
  { field: "analyses", label: "Failed analyses", kind: "analyses" },
];

const metricColors: Partial<Record<keyof ReportMetrics, LabelProps["color"]>> = {
  totalRecords: "blue",
  total_analyzed: "blue",
  evaluableRecords: "blue",
  mismatchRate: "red",
  mismatches: "red",
  rhsaMismatches: "red",
  fail_count: "red",
  missingDataCount: "orange",
  needs_review_count: "orange",
  pass_count: "green",
  presentCount: "green",
  matchCount: "green",
};

function metricValue(value: number | null | undefined, percentage = false) {
  return value == null
    ? "—"
    : `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${percentage ? "%" : ""}`;
}

function MetricsCard({
  name,
  metrics,
}: {
  name: AnalysisName;
  metrics?: ReportMetrics | null;
}) {
  const successRate = metrics?.successRate;
  return (
    <Card isCompact className="certifications-report-card" data-analysis={name}>
      <CardHeader>
        <CardTitle>
          <span className="certifications-report-card-title">
            <span className="certifications-report-card-icon">
              <ReportAnalysisIcon name={name} />
            </span>
            {reportAnalyses[name].title}
          </span>
        </CardTitle>
      </CardHeader>
      <CardBody>
        <div className="certifications-report-score">
          <span>Success rate</span>
          <strong>{metricValue(metrics?.successRate, true)}</strong>
        </div>
        {successRate != null && successRate >= 0 && successRate <= 100 && (
          <div className="certifications-report-score-bar" aria-hidden="true">
            <span style={{ width: `${successRate}%` }} />
          </div>
        )}
        <DescriptionList isCompact isHorizontal>
          {metricDefinitions
            .filter(({ field }) => metrics && Object.hasOwn(metrics, field))
            .map(({ field, label, percentage }) => {
              const value = metrics?.[field];
              return (
                <DescriptionListGroup key={field}>
                  <DescriptionListTerm>{label}</DescriptionListTerm>
                  <DescriptionListDescription>
                    {value == null ? "—" : (
                      <Label
                        isCompact
                        color={value === 0 ? "grey" : metricColors[field] ?? "grey"}
                      >
                        {metricValue(value, percentage)}
                      </Label>
                    )}
                  </DescriptionListDescription>
                </DescriptionListGroup>
              );
            })}
        </DescriptionList>
      </CardBody>
    </Card>
  );
}

function SummaryReport({ summary }: { summary: ReportSummaryDocument }) {
  const failures = new Map<string, Set<AnalysisName>>();
  for (const name of analysisNames) {
    for (const cve of summary.scores[name]?.failedCves ?? []) {
      if (!cve.trim()) continue;
      const analyses = failures.get(cve) ?? new Set<AnalysisName>();
      analyses.add(name);
      failures.set(cve, analyses);
    }
  }
  const rows: ReportRow[] = Array.from(failures, ([cve, analyses]) => ({
    cve,
    analyses: [...analyses],
  }));
  return (
    <>
      <Content component="p">
        Generated at: <ReportTimestamp value={summary.generatedAt} />
      </Content>
      <div className="certifications-report-scores">
        {analysisNames.map((name) => (
          <MetricsCard
            key={name}
            name={name}
            metrics={summary.scores[name]}
          />
        ))}
      </div>
      <Content component="h2" className="pf-v6-u-mt-lg">
        Failed CVEs
      </Content>
      {rows.length ? (
        <ReportTable rows={rows} columns={failedCveColumns} label="Failed CVEs" />
      ) : (
        <Content component="p">
          {analysisNames.some((name) => summary.scores[name]?.failedCves == null)
            ? "No failed CVEs are listed in the available data."
            : "No failed CVEs are listed in this report."}
        </Content>
      )}
    </>
  );
}

export default function ReportContent({
  name,
  data,
}: {
  name: ReportDocumentName;
  data: unknown;
}) {
  if (name === "summary") {
    const summary = readReportSummary(data);
    return summary ? <SummaryReport summary={summary} /> : <UnsupportedReport />;
  }
  const analysis = readReportAnalysis(name, data);
  if (!analysis) return <UnsupportedReport />;
  return (
    <>
      <div className="certifications-report-analysis-metrics">
        <MetricsCard name={name} metrics={analysis.metrics} />
      </div>
      {analysis.generatedAt && (
        <Content component="p">
          Analyzed at: <ReportTimestamp value={analysis.generatedAt} />
        </Content>
      )}
      {analysis.summary && <Content component="p">{analysis.summary}</Content>}
      <ReportTable
        rows={analysis.rows}
        columns={reportAnalyses[name].columns}
        label={`${reportAnalyses[name].title} analysis`}
        expandable={name === "affectedness"}
      />
    </>
  );
}
