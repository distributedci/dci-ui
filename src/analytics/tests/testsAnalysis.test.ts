import type { IAnalyticsTestsJob } from "types";
import {
  analyseTests,
  buildTestcaseJobsQuery,
  getPropertyValues,
  parseTestcaseId,
} from "./testsAnalysis";
import { analyticsTwoJobs } from "analytics/analyticsTestData";

describe("getTestingTrend", () => {
  test("getTestingTrend no data", () => {
    expect(analyseTests([])).toEqual([]);
  });

  test("get testing trend with 2 jobs", () => {
    const jobs: IAnalyticsTestsJob[] = [
      {
        ...analyticsTwoJobs[0],
        tests: [
          {
            file_id: "71e07cda-a17d-48be-9d9f-211732216ef9",
            name: "test without testsuites",
          },
          {
            file_id: "84635f7f-ad47-4793-8769-0eb46c160640",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "success",
                    classname: "class1",
                    name: "testcase 1",
                  },
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 2",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        ...analyticsTwoJobs[1],
        tests: [
          {
            file_id: "7fbd3bd3-1591-43b4-8753-a5b7e3f8230f",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const trend = analyseTests(jobs);
    expect(trend).toEqual([
      {
        testsuiteName: "testsuite",
        classname: "class1",
        filename: "test 2",
        name: "testcase 1",
        id: "testsuite|test 2|class1|testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: "84635f7f-ad47-4793-8769-0eb46c160640",
            status: "success",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: "7fbd3bd3-1591-43b4-8753-a5b7e3f8230f",
            status: "failure",
          },
        ],
      },
      {
        testsuiteName: "testsuite",
        id: "testsuite|test 2|class1|testcase 2",
        tickets: [],
        defectTypes: [],
        ignored: false,
        classname: "class1",
        filename: "test 2",
        name: "testcase 2",
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: "84635f7f-ad47-4793-8769-0eb46c160640",
            status: "failure",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: null,
            status: "absent",
          },
        ],
      },
    ]);
  });

  test("nrt get testing keep same number of jobs", () => {
    const jobs: IAnalyticsTestsJob[] = [
      {
        ...analyticsTwoJobs[0],
        tests: [],
      },
      {
        ...analyticsTwoJobs[1],
        tests: [
          {
            file_id: "e2e8403e-ec24-4860-bae0-5e22e78922bb",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const trend = analyseTests(jobs);
    expect(trend).toEqual([
      {
        testsuiteName: "testsuite",
        id: "testsuite|test 2|class1|testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        classname: "class1",
        filename: "test 2",
        name: "testcase 1",
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: null,
            status: "absent",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: "e2e8403e-ec24-4860-bae0-5e22e78922bb",
            status: "failure",
          },
        ],
      },
    ]);
  });

  test("nrt same testcases are per test files and testsuite", () => {
    const jobs: IAnalyticsTestsJob[] = [
      {
        ...analyticsTwoJobs[0],
        tests: [
          {
            file_id: "fae5597a-aed0-447f-9852-d6513c8c8583",
            name: "test 1",
            testsuites: [
              {
                name: "testsuite1",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        ...analyticsTwoJobs[1],
        tests: [
          {
            file_id: "2b131003-b149-4d32-bf7d-b3ad5bc1fede",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite1",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                  },
                ],
              },
              {
                name: "testsuite2",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const trend = analyseTests(jobs);
    expect(trend).toEqual([
      {
        testsuiteName: "testsuite1",
        id: "testsuite1|test 1|class1|testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        classname: "class1",
        filename: "test 1",
        name: "testcase 1",
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: "fae5597a-aed0-447f-9852-d6513c8c8583",
            status: "failure",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: null,
            status: "absent",
          },
        ],
      },
      {
        testsuiteName: "testsuite1",
        id: "testsuite1|test 2|class1|testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        classname: "class1",
        filename: "test 2",
        name: "testcase 1",
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: null,
            status: "absent",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: "2b131003-b149-4d32-bf7d-b3ad5bc1fede",
            status: "failure",
          },
        ],
      },
      {
        testsuiteName: "testsuite2",
        id: "testsuite2|test 2|class1|testcase 1",
        tickets: [],
        defectTypes: [],
        ignored: false,
        classname: "class1",
        filename: "test 2",
        name: "testcase 1",
        jobs: [
          {
            id: analyticsTwoJobs[0].id,
            created_at: analyticsTwoJobs[0].created_at,
            fileId: null,
            status: "absent",
          },
          {
            id: analyticsTwoJobs[1].id,
            created_at: analyticsTwoJobs[1].created_at,
            fileId: "2b131003-b149-4d32-bf7d-b3ad5bc1fede",
            status: "failure",
          },
        ],
      },
    ]);
  });
});

describe("parseTestcaseId", () => {
  test("parse a test case id", () => {
    expect(parseTestcaseId("testsuite|test 2|class1|testcase 1")).toEqual({
      testsuiteName: "testsuite",
      filename: "test 2",
      classname: "class1",
      name: "testcase 1",
    });
  });

  test("parse a test case id with an empty class name", () => {
    expect(
      parseTestcaseId(
        "du_robustness_basic_sanity_10|du_robustness_10_times||test_nto_profiles",
      ),
    ).toEqual({
      testsuiteName: "du_robustness_basic_sanity_10",
      filename: "du_robustness_10_times",
      classname: "",
      name: "test_nto_profiles",
    });
  });

  test("parse a test case id with a | in the file name", () => {
    expect(parseTestcaseId("testsuite|test|2|class1|testcase 1")).toEqual({
      testsuiteName: "testsuite",
      filename: "test|2",
      classname: "class1",
      name: "testcase 1",
    });
  });

  test("invalid test case id", () => {
    expect(parseTestcaseId("")).toBeNull();
    expect(parseTestcaseId("testsuite|class1|testcase 1")).toBeNull();
  });
});

describe("buildTestcaseJobsQuery", () => {
  const identity = parseTestcaseId("testsuite|test 2|class1|testcase 1")!;

  test("query without user query", () => {
    expect(buildTestcaseJobsQuery("", identity)).toEqual(
      "(tests.name='test 2') and (tests.testsuites.name='testsuite') and (tests.testsuites.testcases.classname='class1') and (tests.testsuites.testcases.name='testcase 1')",
    );
  });

  test("combine the user query with the test case filter", () => {
    expect(
      buildTestcaseJobsQuery(
        "(topic.name='OCP') and (status='success')",
        identity,
      ),
    ).toEqual(
      "((topic.name='OCP') and (status='success')) and ((tests.name='test 2') and (tests.testsuites.name='testsuite') and (tests.testsuites.testcases.classname='class1') and (tests.testsuites.testcases.name='testcase 1'))",
    );
  });

  test("identity with a single quote cannot be filtered", () => {
    expect(
      buildTestcaseJobsQuery("", { ...identity, name: "it's broken" }),
    ).toBeNull();
  });
});

describe("getPropertyValues", () => {
  test("extract the values of the given property", () => {
    expect(
      getPropertyValues(
        [
          { name: "ticket", value: "DCI-1234" },
          { name: "defect-type", value: "product" },
          { name: "ticket", value: "" },
        ],
        "ticket",
      ),
    ).toEqual(["DCI-1234"]);
  });

  test("no properties", () => {
    expect(getPropertyValues(undefined, "ticket")).toEqual([]);
  });
});

describe("analyseTests with tickets", () => {
  test("collect the unique tickets of a test case across jobs", () => {
    const jobs: IAnalyticsTestsJob[] = [
      {
        ...analyticsTwoJobs[1],
        tests: [
          {
            file_id: "f1",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                    properties: [{ name: "ticket", value: "DCI-1234" }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        ...analyticsTwoJobs[0],
        tests: [
          {
            file_id: "f2",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                    properties: [
                      { name: "ticket", value: "DCI-1234" },
                      { name: "ticket", value: "DCI-5678" },
                      { name: "defect-type", value: "product" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const [testcase] = analyseTests(jobs);
    expect(testcase.tickets.sort()).toEqual(["DCI-1234", "DCI-5678"]);
    expect(testcase.defectTypes).toEqual(["product"]);
  });
});

describe("analyseTests with ignored test cases", () => {
  test("mark a test case with a non empty ignored property as ignored", () => {
    const jobs: IAnalyticsTestsJob[] = [
      {
        ...analyticsTwoJobs[1],
        tests: [
          {
            file_id: "f1",
            name: "test 2",
            testsuites: [
              {
                name: "testsuite",
                testcases: [
                  {
                    action: "failure",
                    classname: "class1",
                    name: "testcase 1",
                    properties: [{ name: "ignored", value: "true" }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const [testcase] = analyseTests(jobs);
    expect(testcase.ignored).toBe(true);
  });
});
