import { sortByNewestFirst } from "services/sort";
import type { IStat } from "analytics/jobsStats/jobStats";
import { statusColorMap } from "./JobsFlaskyGraph";
import type { TestcaseEntry, TestCaseResult } from "./testsAnalysis";

export type TestcaseCounts = {
  success: number;
  failure: number;
  error: number;
  skipped: number;
  ignored: number;
  successRate: number;
};

export type TestcaseStats = TestcaseCounts & { lastStatus: TestCaseResult };

export type TestcaseStatsEntry = TestcaseEntry & { stats: TestcaseStats };

export type TestcaseAggregateEntry = {
  id: string;
  testsuiteName: string;
  filename: string;
  classname: string;
  name: string;
  tickets: string[];
  defectTypes: string[];
  ignored: boolean;
  stats: TestcaseCounts;
};

export type TestcaseSortKey =
  | "testsuiteName"
  | "filename"
  | "classname"
  | "name"
  | "tickets"
  | keyof TestcaseCounts;

export function lastExecutedStatus(testcase: TestcaseEntry): TestCaseResult {
  const sortedJobs = sortByNewestFirst(testcase.jobs);
  const lastJob = sortedJobs.find((job) => job.status !== "absent");
  return lastJob?.status ?? "absent";
}

export function computeSuccessRate(counts: {
  success: number;
  failure: number;
  error: number;
}) {
  const counted = counts.success + counts.failure + counts.error;
  return counted === 0 ? 0 : (counts.success / counted) * 100;
}

/**
 * Move the failure and error runs of an ignored test case to the ignored
 * count so they are excluded from the failed tests counts everywhere.
 */
export function moveIgnoredFailures(
  counts: { failure: number; error: number; ignored: number },
  ignored: boolean,
) {
  if (ignored) {
    counts.ignored += counts.failure + counts.error;
    counts.failure = 0;
    counts.error = 0;
  }
}

export function computeTestcaseStats(testcase: TestcaseEntry): TestcaseStats {
  const counts = {
    success: 0,
    failure: 0,
    error: 0,
    skipped: 0,
    ignored: 0,
  };
  for (const job of testcase.jobs) {
    if (job.status in counts) {
      counts[job.status as keyof typeof counts] += 1;
    }
  }
  moveIgnoredFailures(counts, testcase.ignored);
  return {
    ...counts,
    successRate: computeSuccessRate(counts),
    lastStatus: lastExecutedStatus(testcase),
  };
}

export function withTestcaseStats(
  testcases: TestcaseEntry[],
): TestcaseStatsEntry[] {
  return testcases.map((testcase) => ({
    ...testcase,
    stats: computeTestcaseStats(testcase),
  }));
}

export type GlobalTestsStats = {
  testcases: number;
  runs: number;
  success: number;
  failure: number;
  error: number;
  skipped: number;
  ignored: number;
  successRate: number;
};
export function computeGlobalStats(
  testcases: TestcaseAggregateEntry[],
): GlobalTestsStats {
  const totals = {
    success: 0,
    failure: 0,
    error: 0,
    skipped: 0,
    ignored: 0,
  };
  for (const testcase of testcases) {
    for (const status of Object.keys(totals) as (keyof typeof totals)[]) {
      totals[status] += testcase.stats[status];
    }
  }
  return {
    testcases: testcases.length,
    runs:
      totals.success +
      totals.failure +
      totals.error +
      totals.skipped +
      totals.ignored,
    ...totals,
    successRate: computeSuccessRate(totals),
  };
}

export type TrackedFailuresStats = {
  failed: number;
  tracked: number;
  trackedRate: number;
};

/**
 * Statistics about the failed runs (failure or error) belonging to test cases
 * tracked by a Jira ticket. The counts are in runs to be consistent with the
 * failure and error counts of the global stats.
 */
export function computeTrackedFailures(
  testcases: TestcaseAggregateEntry[],
): TrackedFailuresStats {
  let failed = 0;
  let tracked = 0;
  for (const testcase of testcases) {
    const failures = testcase.stats.failure + testcase.stats.error;
    failed += failures;
    if (testcase.tickets.length > 0) {
      tracked += failures;
    }
  }
  return {
    failed,
    tracked,
    trackedRate: failed === 0 ? 0 : (tracked / failed) * 100,
  };
}

export function runsToStat(counts: {
  success: number;
  failure: number;
  error: number;
  skipped: number;
  ignored: number;
}): Record<string, IStat> {
  return {
    success: {
      color: statusColorMap.success,
      total: counts.success,
      label: "success",
    },
    skipped: {
      color: statusColorMap.skipped,
      total: counts.skipped,
      label: "skipped",
    },
    failure: {
      color: statusColorMap.failure,
      total: counts.failure,
      label: "failure",
    },
    error: {
      color: statusColorMap.error,
      total: counts.error,
      label: "error",
    },
    ignored: {
      color: statusColorMap.ignored,
      total: counts.ignored,
      label: "ignored",
    },
  };
}

export type TestcaseGroupKey = "testsuiteName" | "filename" | "classname";

/**
 * Group the runs of the given test cases by one of their identity fields and
 * return one status stat per group.
 */
export function groupTestsStats(
  testcases: TestcaseAggregateEntry[],
  groupKey: TestcaseGroupKey,
): Record<string, Record<string, IStat>> {
  const countsByGroup: Record<
    string,
    {
      success: number;
      failure: number;
      error: number;
      skipped: number;
      ignored: number;
    }
  > = {};
  for (const testcase of testcases) {
    const groupName = testcase[groupKey];
    if (countsByGroup[groupName] === undefined) {
      countsByGroup[groupName] = {
        success: 0,
        failure: 0,
        error: 0,
        skipped: 0,
        ignored: 0,
      };
    }
    const counts = countsByGroup[groupName];
    for (const status of Object.keys(counts) as (keyof typeof counts)[]) {
      counts[status] += testcase.stats[status];
    }
  }
  return Object.fromEntries(
    Object.entries(countsByGroup).map(([groupName, counts]) => [
      groupName,
      runsToStat(counts),
    ]),
  );
}

export function formatSuccessRate(successRate: number) {
  return `${Math.round(successRate)}%`;
}

export function filterTestcases<
  T extends Pick<
    TestcaseEntry,
    "testsuiteName" | "filename" | "classname" | "name"
  >,
>(testcases: T[], filter: string): T[] {
  const searched = filter.trim().toLowerCase();
  if (searched === "") {
    return testcases;
  }
  return testcases.filter((testcase) =>
    `${testcase.testsuiteName} ${testcase.filename} ${testcase.classname} ${testcase.name}`
      .toLowerCase()
      .includes(searched),
  );
}

export function sortTestcases(
  testcases: TestcaseAggregateEntry[],
  key: TestcaseSortKey,
  direction: "asc" | "desc",
): TestcaseAggregateEntry[] {
  const sorted = [...testcases].sort((testcase1, testcase2) => {
    const value1 = getSortValue(testcase1, key);
    const value2 = getSortValue(testcase2, key);
    if (typeof value1 === "number" && typeof value2 === "number") {
      return value1 - value2;
    }
    return String(value1).localeCompare(String(value2));
  });
  return direction === "desc" ? sorted.reverse() : sorted;
}

function getSortValue(
  testcase: TestcaseAggregateEntry,
  key: TestcaseSortKey,
): string | number {
  if (key in testcase.stats) {
    return testcase.stats[key as keyof TestcaseCounts];
  }
  const value = testcase[
    key as Exclude<TestcaseSortKey, keyof TestcaseCounts>
  ];
  if (Array.isArray(value)) {
    return value.join(",");
  }
  return value;
}
