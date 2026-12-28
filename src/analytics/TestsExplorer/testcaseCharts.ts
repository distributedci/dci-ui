import { getJobKey } from "analytics/analyticsJob";
import type { IAnalyticsJob, IGroupByKey } from "types";
import type { IStat } from "analytics/jobsStats/jobStats";
import type { TestcaseEntry } from "analytics/tests/testsAnalysis";
import {
  statusColorMap,
  type TestcaseStatusKey,
} from "analytics/tests/JobsFlaskyGraph";

const runStatuses = (Object.keys(statusColorMap) as TestcaseStatusKey[]).filter(
  (status) => status !== "absent",
);

/**
 * Compute statistics of a test case results, grouping its runs by groupByKey.
 * The failure and error runs of an ignored test case are counted as ignored.
 */
export function getTestcaseStatsByGroup(
  testcase: TestcaseEntry,
  jobs: IAnalyticsJob[],
  groupByKey: IGroupByKey,
): Record<string, Record<string, IStat>> {
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const result: Record<string, Record<string, IStat>> = {};
  for (const run of testcase.jobs) {
    if (run.status === "absent") {
      continue;
    }
    const job = jobsById.get(run.id);
    if (job === undefined) {
      continue;
    }
    const groupName = getJobKey(job, groupByKey);
    if (groupName === null) {
      continue;
    }
    if (result[groupName] === undefined) {
      const initial: Record<string, IStat> = {};
      for (const status of runStatuses) {
        initial[status] = {
          color: statusColorMap[status],
          total: 0,
          label: status,
        };
      }
      result[groupName] = initial;
    }
    const status =
      testcase.ignored &&
      (run.status === "failure" || run.status === "error")
        ? "ignored"
        : run.status;
    result[groupName][status].total += 1;
  }
  return result;
}
