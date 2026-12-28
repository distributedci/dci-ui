import { Link } from "react-router";
import { Label, LabelColor } from "@patternfly/react-core";
import {
  chart_color_black_200,
  chart_color_green_300,
  chart_color_orange_200,
  chart_color_red_orange_300,
  chart_color_red_orange_400,
  chart_color_yellow_300,
} from "@patternfly/react-tokens";
import { sortByOldestFirst } from "services/sort";
import type { TestCaseResult, TestcaseEntry } from "./testsAnalysis";

export type TestcaseStatusKey = TestCaseResult | "ignored";

export const statusColorMap: Record<TestcaseStatusKey, string> = {
  success: chart_color_green_300.var,
  skipped: chart_color_orange_200.var,
  failure: chart_color_red_orange_300.var,
  error: chart_color_red_orange_400.var,
  absent: chart_color_black_200.var,
  ignored: chart_color_yellow_300.var,
};

export function JobsFlaskyGraph({
  testcase,
  jobs,
  ignored = false,
}: {
  testcase: string;
  jobs: TestcaseEntry["jobs"];
  ignored?: boolean;
}) {
  return (
    <div className="flex" style={{ gap: "1px" }}>
      {sortByOldestFirst(jobs).map((job) => {
        const title = `Job: ${job.id}\nStatus: ${job.status}${ignored ? " (ignored)" : ""}\nCreated at: ${job.created_at}`;
        const color =
          ignored && (job.status === "failure" || job.status === "error")
            ? statusColorMap.ignored
            : statusColorMap[job.status] || statusColorMap.absent;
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
              backgroundColor: color,
            }}
          />
        );
      })}
    </div>
  );
}

export function StatusChip({ status }: { status: TestcaseStatusKey }) {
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

const statusLabelColors: Record<TestcaseStatusKey, LabelColor> = {
  success: LabelColor.green,
  skipped: LabelColor.orange,
  failure: LabelColor.red,
  error: LabelColor.red,
  absent: LabelColor.grey,
  ignored: LabelColor.yellow,
};

// display a number of runs with the color of their status, like the per job
// test case page. A count of 0 is displayed as a plain number.
export function StatusCount({
  status,
  total,
}: {
  status: TestcaseStatusKey;
  total: number;
}) {
  if (total === 0) {
    return <span>{total}</span>;
  }
  return (
    <Label isCompact color={statusLabelColors[status]}>
      {total}
    </Label>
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
            backgroundColor: statusColorMap[colorKey as TestcaseStatusKey],
            textAlign: "center",
          }}
        >
          {colorKey}
        </div>
      ))}
    </div>
  );
}
