import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import {
  Content,
  PageSection,
  Tab,
  TabContentBody,
  Tabs,
  TabTitleIcon,
  TabTitleText,
} from "@patternfly/react-core";
import { Breadcrumb, EmptyState } from "ui";
import { useAuth } from "auth/authSelectors";
import { useTitle } from "hooks/useTitle";
import {
  useListVulnerabilityScanReportsQuery,
} from "../vulnerabilityScansApi";
import { isReportDocumentName } from "../reportDocuments";
import { scanReportUrl } from "../scanUrls";
import { ReportAnalysisIcon } from "./ReportAnalysis";
import {
  AffectednessTabContent,
  CvssTabContent,
  PackageTabContent,
  RhsaTabContent,
  SeverityTabContent,
  SummaryTabContent,
} from "./ReportTabContents";
import "./ScanReportPage.css";
import { ReportMetadata } from "./ReportMetadata";
import ReportHistorySelect from "certifications/Report/ReportHistorySelect";

function ScanReport({
  certificationId,
  scanId,
  reportId,
}: {
  certificationId: string;
  scanId: string;
  reportId?: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const canReadDetails = Boolean(currentUser?.hasReadOnlyRole);
  const requestedTab = searchParams.get("tab");
  const activeTab =
    isReportDocumentName(requestedTab) &&
    (requestedTab === "summary" || canReadDetails)
      ? requestedTab
      : "summary";

  const { data: vulnerabilityScanReportsData } =
    useListVulnerabilityScanReportsQuery(
      { certification_id: certificationId, id: scanId },
      { refetchOnMountOrArgChange: true },
    );

  const reports =
    vulnerabilityScanReportsData?.vulnerability_scan_reports || [];
  const report = reportId
    ? reports.find(({ id }) => id === reportId) || null
    : reports[0] || null;

  // const [searchParams, setSearchParams] = useSearchParams();
  // const { currentUser } = useAuth();
  // const canReadDetails = Boolean(currentUser?.hasReadOnlyRole);
  // const requestedTab = searchParams.get("tab");
  // const activeTab =
  //   isReportDocumentName(requestedTab) &&
  //   (requestedTab === "summary" || canReadDetails)
  //     ? requestedTab
  //     : "summary";
  // const scanQuery = useGetVulnerabilityScanQuery(
  //   scan,
  //   { refetchOnMountOrArgChange: true },
  // );
  // const scanAvailable = Boolean(scanQuery.currentData) && !scanQuery.isError;
  // const reportQuery = useGetVulnerabilityScanReportQuery(
  //   reportId && scanAvailable
  //     ? {
  //       ...scan,
  //         report_id: reportId,
  //       }
  //     : skipToken,
  //   { refetchOnMountOrArgChange: true },
  // );
  // const report = reportQuery.currentData;
  // const tabContentProps: ReportTabContentProps = {
  //   scan,
  //   reportId: report?.id ?? reportId ?? "",
  // };

  return (
    <PageSection>
      <Breadcrumb
        links={[
          { to: "/", title: "DCI" },
          { to: "/certifications", title: "Certification" },
          { title: "Report" },
        ]}
      />
      <Content component="h1">Vulnerability scan report</Content>

      <ReportHistorySelect
        reports={reports}
        selected={report || undefined}
        onSelect={(report_id) =>
          navigate(
            {
              pathname: scanReportUrl({
                certification_id: certificationId,
                id: scanId,
                report_id,
              }),
              search: location.search,
            },
            { state: location.state },
          )
        }
      />

      <ReportMetadata report={report} />

      <Tabs
        activeKey={activeTab}
        aria-label="Report analyses"
        onSelect={(_, name) => {
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set("tab", name as string);
              return next;
            },
            { state: location.state },
          );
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
        >
          <TabContentBody hasPadding>
            <SummaryTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>
        <Tab
          eventKey="severity"
          isHidden={!canReadDetails}
          title={
            <>
              <TabTitleIcon>
                <ReportAnalysisIcon name="severity" />
              </TabTitleIcon>
              <TabTitleText>Severity</TabTitleText>
            </>
          }
        >
          <TabContentBody key={`severity/${activeTab}`} hasPadding>
            <SeverityTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>

        <Tab
          eventKey="cvss"
          isHidden={!canReadDetails}
          title={
            <>
              <TabTitleIcon>
                <ReportAnalysisIcon name="cvss" />
              </TabTitleIcon>
              <TabTitleText>CVSS</TabTitleText>
            </>
          }
        >
          <TabContentBody key={`cvss/${activeTab}`} hasPadding>
            <CvssTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>
        <Tab
          eventKey="rhsa"
          isHidden={!canReadDetails}
          title={
            <>
              <TabTitleIcon>
                <ReportAnalysisIcon name="rhsa" />
              </TabTitleIcon>
              <TabTitleText>RHSA</TabTitleText>
            </>
          }
        >
          <TabContentBody key={`rhsa/${activeTab}`} hasPadding>
            <RhsaTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>
        <Tab
          eventKey="affectedness"
          isHidden={!canReadDetails}
          title={
            <>
              <TabTitleIcon>
                <ReportAnalysisIcon name="affectedness" />
              </TabTitleIcon>
              <TabTitleText>Affectedness</TabTitleText>
            </>
          }
        >
          <TabContentBody key={`affectedness/${activeTab}`} hasPadding>
            <AffectednessTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>
        <Tab
          eventKey="package"
          isHidden={!canReadDetails}
          title={
            <>
              <TabTitleIcon>
                <ReportAnalysisIcon name="package" />
              </TabTitleIcon>
              <TabTitleText>Package</TabTitleText>
            </>
          }
        >
          <TabContentBody key={`package/${activeTab}`} hasPadding>
            <PackageTabContent
              certificationId={certificationId}
              scanId={scanId}
              reportId={report?.id}
            />
          </TabContentBody>
        </Tab>
      </Tabs>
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
      certificationId={certification_id}
      scanId={scan_id}
      reportId={report_id}
    />
  );
}
