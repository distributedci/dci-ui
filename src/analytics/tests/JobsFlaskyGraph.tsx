import { Link } from "react-router";
import {
  chart_color_black_200,
  chart_color_green_300,
  chart_color_orange_200,
  chart_color_red_orange_300,
  chart_color_red_orange_400,
} from "@patternfly/react-tokens";
import { sortByOldestFirst } from "services/sort";
import type { TestCaseResult, TestcaseEntry } from "./testsAnalysis";

export const statusColorMap: Record<TestCaseResult, string> = {
  success: chart_color_green_300.var,
  skipped: chart_color_orange_200.var,
  failure: chart_color_red_orange_300.var,
  error: chart_color_red_orange_400.var,
  absent: chart_color_black_200.var,
};

export function JobsFlaskyGraph({
  testcase,
  jobs,
}: {
  testcase: string;
  jobs: TestcaseEntry["jobs"];
}) {
  return (
    <div className="flex" style={{ gap: "1px" }}>
      {sortByOldestFirst(jobs).map((job) => {
        const title = `Job: ${job.id}\nStatus: ${job.status}\nCreated at: ${job.created_at}`;
        return job.status === "absent" ? (
          <div
            key={job.id}
            title={title}
            style={{
              flex: 1,
              height: "20px",
              backgroundColor: statusColorMap.absent,
            }}
          />
        ) : (
          <Link
            key={job.id}
            target="_blank"
            rel="noopener noreferrer"
            title={title}
            to={`/jobs/${job.id}/tests/${job.fileId}?testcase=${testcase}`}
            style={{
              flex: 1,
              height: "20px",
              backgroundColor:
                statusColorMap[job.status] || statusColorMap.absent,
            }}
          />
        );
      })}
    </div>
  );
}

export function StatusChip({ status }: { status: TestCaseResult }) {
  return (
    <span
      style={{
        padding: "0 .2em",
        fontSize: "12px",
        textAlign: "center",
        backgroundColor: statusColorMap[status],
      }}
    >
      {status}
    </span>
  );
}

export function Legend() {
  return (
    <div className="flex" style={{ gap: "1px" }}>
      {Object.keys(statusColorMap).map((colorKey) => (
        <div
          key={colorKey}
          style={{
            padding: "0 .2em",
            flex: 1,
            fontSize: "12px",
            backgroundColor: statusColorMap[colorKey as TestCaseResult],
            textAlign: "center",
          }}
        >
          {colorKey}
        </div>
      ))}
    </div>
  );
}
