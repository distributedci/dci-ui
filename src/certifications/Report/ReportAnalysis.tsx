import {
  BugIcon,
  ChartBarIcon,
  CubeIcon,
  FileAltIcon,
  SearchIcon,
  TachometerAltIcon,
} from "@patternfly/react-icons";
import { reportAnalyses } from "../reportDocuments";
import type { AnalysisName, ReportDocumentName } from "../reportTypes";

const analysisIcons = {
  summary: ChartBarIcon,
  severity: BugIcon,
  cvss: TachometerAltIcon,
  rhsa: FileAltIcon,
  affectedness: SearchIcon,
  package: CubeIcon,
};

export function ReportAnalysisIcon({ name }: { name: ReportDocumentName }) {
  const Icon = analysisIcons[name];
  return (
    <span
      className="certifications-report-analysis-icon"
      data-analysis={name}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}

export function ReportAnalysisLabel({ name }: { name: AnalysisName }) {
  return (
    <span className="certifications-report-analysis-label" data-analysis={name}>
      <ReportAnalysisIcon name={name} />
      {reportAnalyses[name].title}
    </span>
  );
}
