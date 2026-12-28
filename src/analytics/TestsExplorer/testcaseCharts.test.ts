import type { IAnalyticsJob } from "types";
import { analyticsTwoJobs } from "analytics/analyticsTestData";
import type { TestcaseEntry } from "analytics/tests/testsAnalysis";
import { getTestcaseStatsByGroup } from "./testcaseCharts";

const jobs: IAnalyticsJob[] = analyticsTwoJobs;

const testcase: TestcaseEntry = {
  id: "testsuite|test 2|class1|testcase 1",
  testsuiteName: "testsuite",
  filename: "test 2",
  classname: "class1",
  name: "testcase 1",
  tickets: [],
  defectTypes: [],
  ignored: false,
  jobs: [
    {
      id: analyticsTwoJobs[0].id,
      created_at: analyticsTwoJobs[0].created_at,
      fileId: "file1",
      status: "failure",
    },
    {
      id: analyticsTwoJobs[1].id,
      created_at: analyticsTwoJobs[1].created_at,
      fileId: "file2",
      status: "success",
    },
    {
      id: "unknown-job",
      created_at: "2024-12-06T16:32:24.840989",
      fileId: "file3",
      status: "error",
    },
    {
      id: "absent-job",
      created_at: "2024-12-07T16:32:24.840989",
      fileId: null,
      status: "absent",
    },
  ],
};

describe("getTestcaseStatsByGroup", () => {
  test("group the test case runs by topic", () => {
    const stats = getTestcaseStatsByGroup(testcase, jobs, "topic");
    expect(Object.keys(stats).sort()).toEqual(["Topic 1", "Topic 2"]);
    expect(stats["Topic 1"].success).toEqual({
      color: expect.any(String),
      total: 1,
      label: "success",
    });
    expect(stats["Topic 2"].failure.total).toEqual(1);
  });

  test("all the statuses are pre populated with a total of 0", () => {
    const stats = getTestcaseStatsByGroup(testcase, jobs, "topic");
    expect(Object.keys(stats["Topic 1"]).sort()).toEqual([
      "error",
      "failure",
      "ignored",
      "skipped",
      "success",
    ]);
    expect(stats["Topic 1"].skipped.total).toEqual(0);
  });

  test("runs without a matching job or with an absent status are ignored", () => {
    const stats = getTestcaseStatsByGroup(testcase, jobs, "topic");
    const totals = Object.values(stats)
      .flatMap((group) => Object.values(group))
      .reduce((acc, stat) => acc + stat.total, 0);
    // only the 2 runs with a job are counted, not the unknown and absent ones
    expect(totals).toEqual(2);
  });

  test("group by job name", () => {
    const stats = getTestcaseStatsByGroup(testcase, jobs, "name");
    expect(stats["job2"].failure.total).toEqual(1);
    expect(stats["job1"].success.total).toEqual(1);
  });

  test("no data", () => {
    expect(getTestcaseStatsByGroup(testcase, [], "topic")).toEqual({});
    expect(
      getTestcaseStatsByGroup({ ...testcase, jobs: [] }, jobs, "topic"),
    ).toEqual({});
  });
});

describe("getTestcaseStatsByGroup with an ignored test case", () => {
  test("count the failure and error runs of an ignored test case as ignored", () => {
    const stats = getTestcaseStatsByGroup(
      { ...testcase, ignored: true },
      jobs,
      "topic",
    );
    // the successful run of Topic 1 is not affected, the failed run of
    // Topic 2 is counted as ignored
    expect(stats["Topic 1"].success.total).toEqual(1);
    expect(stats["Topic 1"].ignored.total).toEqual(0);
    expect(stats["Topic 2"].failure.total).toEqual(0);
    expect(stats["Topic 2"].ignored.total).toEqual(1);
  });
});
