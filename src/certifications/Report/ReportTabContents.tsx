import type { ReactNode } from "react";
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  ContentVariants,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Gallery,
  Label,
  Stack,
  StackItem,
  type LabelProps,
} from "@patternfly/react-core";
import {
  analysisNames,
  metricDefinitions,
  readReportAnalysis,
  readReportSummary,
  reportAnalyses,
} from "../reportDocuments";
import {
  ReportError,
  ReportLoading,
  ReportTimestamp,
  UnsupportedReport,
} from "./ReportStates";
import { ReportAnalysisIcon } from "./ReportAnalysis";
import ReportTable from "./ReportTable";
import { useGetVulnerabilityScanReportDocumentQuery } from "../vulnerabilityScansApi";
import type {
  AnalysisName,
  ReportColumn,
  ReportMetrics,
  ReportRow,
  ReportSummaryDocument,
  ReportDocumentName,
} from "../reportTypes";
import { skipToken } from "@reduxjs/toolkit/query";

interface TabContentProps {
  certificationId: string;
  scanId: string;
  reportId?: string;
}

function useReportDocument(
  name: ReportDocumentName,
  { certificationId, scanId, reportId }: TabContentProps,
) {
  const query = useGetVulnerabilityScanReportDocumentQuery(
    reportId
      ? {
          certification_id: certificationId,
          id: scanId,
          report_id: reportId,
          name,
        }
      : skipToken,
    { refetchOnMountOrArgChange: true },
  );

  return query;
}

function ReportDocumentState({
  query,
  children,
}: {
  query: ReturnType<typeof useReportDocument>;
  children: (data: unknown) => ReactNode;
}) {
  if (query.isError) {
    return (
      <ReportError
        resource="Report document"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.isFetching || query.isUninitialized) {
    return <ReportLoading label="Loading report document" />;
  }
  return <>{children(query.currentData)}</>;
}

const failedCveColumns: ReportColumn[] = [
  { field: "cve", label: "CVE" },
  { field: "analyses", label: "Failed analyses", kind: "analyses" },
];

const metricColors: Partial<Record<keyof ReportMetrics, LabelProps["color"]>> =
  {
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
                    {value == null ? (
                      "—"
                    ) : (
                      <Label
                        isCompact
                        color={
                          value === 0 ? "grey" : (metricColors[field] ?? "grey")
                        }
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

function SummaryTabBody({ summary }: { summary: ReportSummaryDocument }) {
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
    <Stack hasGutter>
      <StackItem>
        <Gallery
          hasGutter
          style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}
        >
          {analysisNames.map((name) => (
            <MetricsCard
              key={name}
              name={name}
              metrics={summary.scores[name]}
            />
          ))}
        </Gallery>
      </StackItem>
      <StackItem>
        <Content component="p">
          Generated at: <ReportTimestamp value={summary.generatedAt} />
        </Content>
      </StackItem>
      <StackItem>
        <Content component={ContentVariants.h2}>Failed CVEs</Content>
      </StackItem>
      <StackItem>
        {rows.length ? (
          <ReportTable
            rows={rows}
            columns={failedCveColumns}
            label="Failed CVEs"
          />
        ) : (
          <Content component="p">
            {analysisNames.some(
              (name) => summary.scores[name]?.failedCves == null,
            )
              ? "No failed CVEs are listed in the available data."
              : "No failed CVEs are listed in this report."}
          </Content>
        )}
      </StackItem>
    </Stack>
  );
}

export function SummaryTabContent(props: TabContentProps) {
  const query = useReportDocument("summary", props);

  return (
    <ReportDocumentState query={query}>
      {(data) => {
        const summary = readReportSummary(data);
        return summary ? (
          <SummaryTabBody summary={summary} />
        ) : (
          <UnsupportedReport />
        );
      }}
    </ReportDocumentState>
  );
}

function AnalysisTabContent({
  name,
  query,
  columns,
  expandable = false,
}: {
  name: AnalysisName;
  query: ReturnType<typeof useReportDocument>;
  columns: ReportColumn[];
  expandable?: boolean;
}) {
  return (
    <ReportDocumentState query={query}>
      {(data) => {
        const analysis = readReportAnalysis(name, data);
        if (!analysis) return <UnsupportedReport />;

        return (
          <Stack hasGutter>
            <StackItem>
              <Gallery
                hasGutter
                style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}
              >
                <MetricsCard name={name} metrics={analysis.metrics} />
              </Gallery>
            </StackItem>
            {analysis.generatedAt && (
              <StackItem>
                <Content component="p">
                  Analyzed at: <ReportTimestamp value={analysis.generatedAt} />
                </Content>
              </StackItem>
            )}
            {analysis.summary && (
              <StackItem>
                <Content component="p">{analysis.summary}</Content>
              </StackItem>
            )}
            <StackItem>
              <ReportTable
                rows={analysis.rows}
                columns={columns}
                label={`${reportAnalyses[name].title} analysis`}
                expandable={expandable}
              />
            </StackItem>
          </Stack>
        );
      }}
    </ReportDocumentState>
  );
}

export function SeverityTabContent(props: TabContentProps) {
  const query = useReportDocument("severity", props);
  return (
    <AnalysisTabContent
      name="severity"
      query={query}
      columns={reportAnalyses.severity.columns}
    />
  );
}

export function CvssTabContent(props: TabContentProps) {
  const query = useReportDocument("cvss", props);
  return (
    <AnalysisTabContent
      name="cvss"
      query={query}
      columns={reportAnalyses.cvss.columns}
    />
  );
}

export function RhsaTabContent(props: TabContentProps) {
  const query = useReportDocument("rhsa", props);
  return (
    <AnalysisTabContent
      name="rhsa"
      query={query}
      columns={reportAnalyses.rhsa.columns}
    />
  );
}

export function AffectednessTabContent(props: TabContentProps) {
  const query = useReportDocument("affectedness", props);
  return (
    <AnalysisTabContent
      name="affectedness"
      query={query}
      columns={reportAnalyses.affectedness.columns}
      expandable
    />
  );
}

export function PackageTabContent(props: TabContentProps) {
  const query = useReportDocument("package", props);
  return (
    <AnalysisTabContent
      name="package"
      query={query}
      columns={reportAnalyses.package.columns}
    />
  );
}
