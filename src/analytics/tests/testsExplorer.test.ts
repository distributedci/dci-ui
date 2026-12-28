import type { TestcaseEntry } from "./testsAnalysis";
import type { TestcaseAggregateEntry } from "./testsExplorer";
import {
  computeGlobalStats,
  computeTestcaseStats,
  computeTrackedFailures,
  filterTestcases,
  formatSuccessRate,
  groupTestsStats,
  lastExecutedStatus,
  runsToStat,
  sortTestcases,
} from "./testsExplorer";

const jobs = [
  {
    id: "job1",
    created_at: "2024-12-04T16:32:24.840989",
    fileId: "file1",
    status: "success" as const,
  },
  {
    id: "job2",
    created_at: "2024-10-17T14:38:41.696112",
    fileId: "file2",
    status: "failure" as const,
  },
];

const testcase: TestcaseEntry = {
  id: "testsuite|test 2|class1|testcase 1",
  testsuiteName: "testsuite",
  filename: "test 2",
  classname: "class1",
  name: "testcase 1",
  tickets: [],
  defectTypes: [],
  ignored: false,
  jobs,
};

describe("computeTestcaseStats", () => {
  test("no data", () => {
    expect(computeTestcaseStats({ ...testcase, jobs: [] })).toEqual({
      success: 0,
      failure: 0,
      error: 0,
      skipped: 0,
      ignored: 0,
      successRate: 0,
      lastStatus: "absent",
    });
  });

  test("move the failures of an ignored test case to the ignored count", () => {
    const stats = computeTestcaseStats({
      ...testcase,
      ignored: true,
      jobs: [
        ...jobs,
        {
          id: "job3",
          created_at: "2024-12-05T16:32:24.840989",
          fileId: "file3",
          status: "error",
        },
      ],
    });
    expect(stats.failure).toEqual(0);
    expect(stats.error).toEqual(0);
    expect(stats.ignored).toEqual(2);
    // the ignored runs are excluded from the success rate denominator
    expect(stats.successRate).toEqual(100);
    expect(stats.lastStatus).toEqual("error");
  });

  test("count statuses, compute success rate and last status", () => {
    const stats = computeTestcaseStats({
      ...testcase,
      jobs: [
        ...jobs,
        {
          id: "job3",
          created_at: "2024-12-05T16:32:24.840989",
          fileId: "file3",
          status: "error",
        },
        {
          id: "job4",
          created_at: "2024-12-06T16:32:24.840989",
          fileId: "file4",
          status: "skipped",
        },
        {
          id: "job5",
          created_at: "2024-12-07T16:32:24.840989",
          fileId: null,
          status: "absent",
        },
      ],
    });
    expect(stats.success).toEqual(1);
    expect(stats.failure).toEqual(1);
    expect(stats.error).toEqual(1);
    expect(stats.skipped).toEqual(1);
    // skipped runs are excluded from the success rate
    expect(stats.successRate).toBeCloseTo(100 / 3, 5);
    expect(stats.lastStatus).toEqual("skipped");
  });

  test("absent jobs are not counted in the success rate", () => {
    const stats = computeTestcaseStats({
      ...testcase,
      jobs: [
        ...jobs,
        {
          id: "job3",
          created_at: "2024-12-05T16:32:24.840989",
          fileId: null,
          status: "absent",
        },
      ],
    });
    expect(stats.successRate).toEqual(50);
  });
});

describe("lastExecutedStatus", () => {
  test("returns the status of the most recent job that ran the testcase", () => {
    expect(lastExecutedStatus(testcase)).toEqual("success");
  });

  test("ignores absent jobs whatever the jobs order", () => {
    expect(
      lastExecutedStatus({
        ...testcase,
        jobs: [...jobs].reverse(),
      }),
    ).toEqual("success");
  });

  test("returns absent when the testcase never ran", () => {
    expect(
      lastExecutedStatus({
        ...testcase,
        jobs: [
          {
            id: "job1",
            created_at: "2024-12-04T16:32:24.840989",
            fileId: null,
            status: "absent",
          },
        ],
      }),
    ).toEqual("absent");
  });
});

describe("formatSuccessRate", () => {
  test("rounds the success rate to the nearest percent", () => {
    expect(formatSuccessRate(33.33333333333333)).toEqual("33%");
    expect(formatSuccessRate(50)).toEqual("50%");
    expect(formatSuccessRate(0)).toEqual("0%");
  });
});

describe("computeGlobalStats", () => {
  test("no data", () => {
    expect(computeGlobalStats([])).toEqual({
      testcases: 0,
      runs: 0,
      success: 0,
      failure: 0,
      error: 0,
      skipped: 0,
      ignored: 0,
      successRate: 0,
    });
  });

  test("sum the stats of all the test cases", () => {
    const stats = computeGlobalStats([
      {
        id: "testsuite|test 2|class1|testcase 1",
        testsuiteName: "testsuite",
        filename: "test 2",
        classname: "class1",
        name: "testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        stats: {
          success: 3,
          failure: 1,
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 75,
        },
      },
      {
        id: "testsuite|test 2|class1|testcase 2",
        testsuiteName: "testsuite",
        filename: "test 2",
        classname: "class1",
        name: "testcase 2",
        tickets: [],
        defectTypes: [],
        ignored: false,
        stats: {
          success: 0,
          failure: 2,
          error: 1,
          skipped: 2,
          ignored: 0,
          successRate: 0,
        },
      },
    ]);
    expect(stats.testcases).toEqual(2);
    expect(stats.runs).toEqual(9);
    expect(stats.success).toEqual(3);
    expect(stats.failure).toEqual(3);
    expect(stats.error).toEqual(1);
    expect(stats.skipped).toEqual(2);
    expect(stats.successRate).toBeCloseTo(300 / 7, 5);
  });
});

describe("groupTestsStats", () => {
  const testcases: TestcaseAggregateEntry[] = [
    {
      id: "testsuite|test 2|class1|testcase 1",
      testsuiteName: "testsuite",
      filename: "test 2",
      classname: "class1",
      name: "testcase 1",
      tickets: [],
      defectTypes: [],
      ignored: false,
      stats: {
        success: 3,
        failure: 1,
        error: 0,
        skipped: 0,
        ignored: 0,
        successRate: 75,
      },
    },
    {
      id: "testsuite2|test 3|class1|testcase 2",
      testsuiteName: "testsuite2",
      filename: "test 3",
      classname: "class1",
      name: "testcase 2",
      tickets: [],
      defectTypes: [],
      ignored: false,
      stats: {
        success: 0,
        failure: 2,
        error: 1,
        skipped: 2,
        ignored: 0,
        successRate: 0,
      },
    },
  ];

  test("no data", () => {
    expect(groupTestsStats([], "testsuiteName")).toEqual({});
  });

  test("group the runs by test suite", () => {
    const stats = groupTestsStats(testcases, "testsuiteName");
    expect(Object.keys(stats).sort()).toEqual(["testsuite", "testsuite2"]);
    expect(stats.testsuite.success.total).toEqual(3);
    expect(stats.testsuite.failure.total).toEqual(1);
    expect(stats.testsuite2.failure.total).toEqual(2);
  });

  test("group the runs by class name", () => {
    const stats = groupTestsStats(testcases, "classname");
    expect(Object.keys(stats)).toEqual(["class1"]);
    expect(stats.class1.success.total).toEqual(3);
    expect(stats.class1.skipped.total).toEqual(2);
  });
});

describe("runsToStat", () => {
  test("build one stat per status with the strip colors", () => {
    const stat = runsToStat({
      success: 1,
      failure: 2,
      error: 3,
      skipped: 4,
      ignored: 5,
    });
    expect(Object.keys(stat).sort()).toEqual([
      "error",
      "failure",
      "ignored",
      "skipped",
      "success",
    ]);
    expect(stat.success).toEqual({
      color: expect.any(String),
      total: 1,
      label: "success",
    });
    expect(stat.error.total).toEqual(3);
    expect(stat.ignored).toEqual({
      color: expect.any(String),
      total: 5,
      label: "ignored",
    });
  });
});

describe("computeTrackedFailures", () => {
  const entry = (
    overrides: Partial<TestcaseAggregateEntry>,
  ): TestcaseAggregateEntry => ({
    id: "testsuite|test 2|class1|testcase 1",
    testsuiteName: "testsuite",
    filename: "test 2",
    classname: "class1",
    name: "testcase 1",
    tickets: [],
    defectTypes: [],
    ignored: false,
    stats: {
      success: 1,
      failure: 1,
      error: 0,
      skipped: 0,
      ignored: 0,
      successRate: 50,
    },
    ...overrides,
  });

  test("no data", () => {
    expect(computeTrackedFailures([])).toEqual({
      failed: 0,
      tracked: 0,
      trackedRate: 0,
    });
  });

  test("count the failed runs of the test cases with a ticket", () => {
    const stats = computeTrackedFailures([
      entry({
        id: "1",
        tickets: ["DCI-1234"],
        stats: {
          success: 1,
          failure: 2,
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 33,
        },
      }),
      entry({ id: "2" }),
      entry({
        id: "3",
        stats: {
          success: 0,
          failure: 0,
          error: 2,
          skipped: 0,
          ignored: 0,
          successRate: 0,
        },
        tickets: ["DCI-5678"],
        defectTypes: [],
        ignored: false,
      }),
      // passing test cases are not counted
      entry({
        id: "4",
        stats: {
          success: 2,
          failure: 0,
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 100,
        },
        tickets: ["DCI-9012"],
        defectTypes: [],
        ignored: false,
      }),
    ]);
    expect(stats.failed).toEqual(5);
    expect(stats.tracked).toEqual(4);
    expect(stats.trackedRate).toBeCloseTo(80, 5);
  });
});

describe("filterTestcases", () => {
  const testcases = [
    testcase,
    {
      ...testcase,
      id: "testsuite|test 2|class2|testcase 2",
      classname: "class2",
      name: "testcase 2",
    },
  ];

  test("empty filter returns all the testcases", () => {
    expect(filterTestcases(testcases, "")).toEqual(testcases);
    expect(filterTestcases(testcases, "   ")).toEqual(testcases);
  });

  test("substring filter is case insensitive on testcase name", () => {
    expect(filterTestcases(testcases, "TESTCASE 1")).toEqual([testcase]);
  });

  test("substring filter works on testsuite, file and class name", () => {
    expect(filterTestcases(testcases, "class2").length).toEqual(1);
    expect(filterTestcases(testcases, "test 2").length).toEqual(2);
    expect(filterTestcases(testcases, "testsuite").length).toEqual(2);
  });

  test("no match", () => {
    expect(filterTestcases(testcases, "doesnotexist")).toEqual([]);
  });
});

describe("sortTestcases", () => {
  const entries: TestcaseAggregateEntry[] = [
    {
      id: "testsuite|test 2|class1|testcase 1",
      testsuiteName: "testsuite",
      filename: "test 2",
      classname: "class1",
      name: "testcase 1",
      tickets: [],
      defectTypes: [],
      ignored: false,
      stats: {
        success: 1,
        failure: 1,
        error: 0,
        skipped: 0,
        ignored: 0,
        successRate: 50,
      },
    },
    {
      id: "testsuite|test 2|class1|testcase 2",
      testsuiteName: "testsuite",
      filename: "test 2",
      classname: "class1",
      name: "testcase 2",
      tickets: [],
      defectTypes: [],
      ignored: false,
      stats: {
        success: 0,
        failure: 2,
        error: 0,
        skipped: 0,
        ignored: 0,
        successRate: 0,
      },
    },
  ];

  test("sort by failure desc puts the most failing testcase first", () => {
    const sorted = sortTestcases(entries, "failure", "desc");
    expect(sorted[0].name).toEqual("testcase 2");
    expect(sorted[0].stats.failure).toEqual(2);
  });

  test("sort by name asc", () => {
    const sorted = sortTestcases(entries, "name", "asc");
    expect(sorted[0].name).toEqual("testcase 1");
    expect(sorted[1].name).toEqual("testcase 2");
  });

  test("sort by successRate desc", () => {
    const sorted = sortTestcases(entries, "successRate", "desc");
    expect(sorted[0].stats.successRate).toEqual(50);
    expect(sorted[0].name).toEqual("testcase 1");
  });
});
