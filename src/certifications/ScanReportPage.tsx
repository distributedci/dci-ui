import { useEffect } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import {
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  PageSection,
  Tab,
  Tabs,
  TabTitleIcon,
  TabTitleText,
} from "@patternfly/react-core";
import { SyncAltIcon } from "@patternfly/react-icons";
import { Breadcrumb, EmptyState } from "ui";
import { useAuth } from "auth/authSelectors";
import { useTitle } from "hooks/useTitle";
import {
  useGetVulnerabilityScanQuery,
  useGetVulnerabilityScanReportDocumentQuery,
  useGetVulnerabilityScanReportQuery,
  useListVulnerabilityScanReportsInfiniteQuery,
} from "./vulnerabilityScansApi";
import {
  analysisNames,
  isRecord,
  isReportDocumentName,
  reportAnalyses,
} from "./reportDocuments";
import { scanReportUrl } from "./scanUrls";
import ReportContent from "./ReportContent";
import { ReportAnalysisIcon } from "./ReportAnalysis";
import ReportHistorySelect from "./ReportHistorySelect";
import { ReportError, ReportLoading, ReportTimestamp } from "./ReportStates";
import type { ScanReference, VulnerabilityScanReport } from "./reportTypes";
import "./certifications.css";

function ReportMetadata({
  scan,
  report,
}: {
  scan: ScanReference;
  report: VulnerabilityScanReport;
}) {
  const fields = [
    { label: "Report ID", value: report.id },
    { label: "Scan ID", value: scan.id },
    { label: "Created at", value: <ReportTimestamp value={report.created_at} /> },
    { label: "Updated at", value: <ReportTimestamp value={report.updated_at} /> },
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

function ScanReport({ scan, reportId }: { scan: ScanReference; reportId?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const canReadDetails = Boolean(currentUser?.hasReadOnlyRole);
  const requestedTab = searchParams.get("tab");
  const activeTab =
    isReportDocumentName(requestedTab) &&
    (requestedTab === "summary" || canReadDetails)
      ? requestedTab
      : "summary";
  const listUrl =
    isRecord(location.state) &&
    typeof location.state.certificationListUrl === "string" &&
    /^\/certifications(?:\?|$)/.test(location.state.certificationListUrl)
      ? location.state.certificationListUrl
      : "/certifications";
  const scanQuery = useGetVulnerabilityScanQuery(scan, {
    refetchOnMountOrArgChange: true,
  });
  const scanAvailable = Boolean(scanQuery.currentData) && !scanQuery.isError;
  const historyQuery = useListVulnerabilityScanReportsInfiniteQuery(scan, {
    skip: !scanAvailable,
    refetchOnMountOrArgChange: true,
  });
  const reportQuery = useGetVulnerabilityScanReportQuery(
    { ...scan, report_id: reportId ?? "" },
    { skip: !reportId || !scanAvailable, refetchOnMountOrArgChange: true },
  );
  const report = reportQuery.currentData;
  const documentQuery = useGetVulnerabilityScanReportDocumentQuery(
    { ...scan, report_id: reportId ?? "", name: activeTab },
    {
      skip: !reportId || !report || !scanAvailable || reportQuery.isError,
      refetchOnMountOrArgChange: true,
    },
  );
  const history = historyQuery.currentData;
  const reports =
    history?.pages.flatMap((page) => page.vulnerability_scan_reports) ?? [];
  const latestReportId = history?.pages[0]?.vulnerability_scan_reports[0]?.id;
  const hasNoReports =
    history?.pages[0]?.vulnerability_scan_reports.length === 0;

  useEffect(() => {
    if (requestedTab !== activeTab) {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("tab", activeTab);
          return next;
        },
        { replace: true, state: location.state },
      );
    }
  }, [requestedTab, activeTab, setSearchParams, location.state]);

  useEffect(() => {
    if (!reportId && latestReportId) {
      const params = new URLSearchParams(location.search);
      params.set("tab", activeTab);
      navigate(
        {
          pathname: scanReportUrl({ ...scan, report_id: latestReportId }),
          search: `?${params}`,
        },
        { replace: true, state: location.state },
      );
    }
  }, [
    reportId,
    latestReportId,
    scan,
    activeTab,
    location.search,
    location.state,
    navigate,
  ]);

  const refresh = () => {
    void scanQuery.refetch();
    if (!historyQuery.isUninitialized) void historyQuery.refetch();
    if (!reportQuery.isUninitialized) void reportQuery.refetch();
    if (!documentQuery.isUninitialized) void documentQuery.refetch();
  };
  const isRefreshing =
    scanQuery.isFetching || historyQuery.isFetching ||
    reportQuery.isFetching || documentQuery.isFetching;
  const loadMoreHistory = () => {
    if (historyQuery.isError && !historyQuery.isFetchNextPageError) {
      void historyQuery.refetch();
    } else {
      void historyQuery.fetchNextPage();
    }
  };

  return (
    <PageSection>
      <Breadcrumb
        links={[
          { to: "/", title: "DCI" },
          { to: listUrl, title: "Certification" },
          { title: "Report" },
        ]}
      />
      <div className="certifications-report-heading" data-analysis="summary">
        <div className="certifications-report-heading-title">
          <span className="certifications-report-heading-icon">
            <ReportAnalysisIcon name="summary" />
          </span>
          <div>
            <Content component="h1">Vulnerability scan report</Content>
            <Content component="p">
              {scanQuery.currentData?.name ?? "Scan report"} · Certification {scan.certification_id}
            </Content>
          </div>
        </div>
        <Button
          variant="secondary"
          icon={<SyncAltIcon />}
          onClick={refresh}
          isDisabled={isRefreshing}
          isLoading={isRefreshing}
        >
          Refresh
        </Button>
      </div>
      {scanQuery.isError ? (
        <ReportError
          resource="Scan"
          error={scanQuery.error}
          onRetry={() => void scanQuery.refetch()}
        />
      ) : !scanQuery.currentData ? (
        <ReportLoading label="Loading scan" />
      ) : !reportId ? (
        historyQuery.isError ? (
          <ReportError
            resource="Report history"
            error={historyQuery.error}
            onRetry={() => void historyQuery.refetch()}
          />
        ) : hasNoReports ? (
          <EmptyState
            title="No reports for this scan"
            info="No active report is available. Refresh after a report has been uploaded."
            action={<Button onClick={refresh}>Refresh</Button>}
          />
        ) : (
          <ReportLoading label="Loading latest report" />
        )
      ) : (
        <>
          {historyQuery.isError && !history ? (
            <ReportError
              resource="Report history"
              error={historyQuery.error}
              onRetry={() => void historyQuery.refetch()}
            />
          ) : (
            <ReportHistorySelect
              reports={reports}
              selected={report}
              hasMore={Boolean(historyQuery.hasNextPage)}
              isLoading={historyQuery.isFetching}
              hasError={historyQuery.isError}
              onLoadMore={loadMoreHistory}
              onSelect={(id) => navigate(
                {
                  pathname: scanReportUrl({ ...scan, report_id: id }),
                  search: location.search,
                },
                { state: location.state },
              )}
            />
          )}
          {reportQuery.isError ? (
            <ReportError
              resource="Report"
              error={reportQuery.error}
              onRetry={() => void reportQuery.refetch()}
            />
          ) : !report ? (
            <ReportLoading label="Loading report" />
          ) : (
            <>
              <ReportMetadata scan={scan} report={report} />
              <Tabs
                activeKey={activeTab}
                aria-label="Report analyses"
                onSelect={(_, name) => {
                  if (isReportDocumentName(name) && (name === "summary" || canReadDetails)) {
                    setSearchParams(
                      (previous) => {
                        const next = new URLSearchParams(previous);
                        next.set("tab", name);
                        return next;
                      },
                      { state: location.state },
                    );
                  }
                }}
              >
                <Tab
                  eventKey="summary"
                  title={
                    <>
                      <TabTitleIcon>
                        <ReportAnalysisIcon name="summary" />
                      </TabTitleIcon>
                      <TabTitleText>Summary</TabTitleText>
                    </>
                  }
                />
                {canReadDetails && analysisNames.map((name) => (
                  <Tab
                    key={name}
                    eventKey={name}
                    title={
                      <>
                        <TabTitleIcon>
                          <ReportAnalysisIcon name={name} />
                        </TabTitleIcon>
                        <TabTitleText>{reportAnalyses[name].title}</TabTitleText>
                      </>
                    }
                  />
                ))}
              </Tabs>
              <div
                className="certifications-report-content"
                aria-busy={documentQuery.isFetching}
              >
                {documentQuery.isError ? (
                  <ReportError
                    resource="Report document"
                    error={documentQuery.error}
                    onRetry={() => void documentQuery.refetch()}
                  />
                ) : documentQuery.isFetching || documentQuery.isUninitialized ? (
                  <ReportLoading label="Loading report document" />
                ) : (
                  <ReportContent
                    key={`${report.id}/${activeTab}`}
                    name={activeTab}
                    data={documentQuery.currentData}
                  />
                )}
              </div>
            </>
          )}
        </>
      )}
    </PageSection>
  );
}

export default function ScanReportPage() {
  useTitle("DCI > Certification > Report");
  const { certification_id, scan_id, report_id } = useParams();
  if (!certification_id || !scan_id) {
    return (
      <EmptyState title="Scan not found" info="The report URL is incomplete." />
    );
  }
  return (
    <ScanReport
      key={`${certification_id}/${scan_id}`}
      scan={{ certification_id, id: scan_id }}
      reportId={report_id}
    />
  );
}
