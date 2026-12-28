import { parseTestsAggregations, testsAggs } from "./testsAggregations";

const aggregations = {
  files: {
    filenames: {
      buckets: [
        {
          key: "test 2",
          doc_count: 8,
          testsuites: {
            testsuite_names: {
              buckets: [
                {
                  key: "testsuite",
                  doc_count: 8,
                  testcases: {
                    classnames: {
                      buckets: [
                        {
                          key: "class1",
                          doc_count: 8,
                          testcase_names: {
                            buckets: [
                              {
                                key: "testcase 1",
                                doc_count: 4,
                                actions: {
                                  buckets: [
                                    { key: "success", doc_count: 3 },
                                    { key: "failure", doc_count: 1 },
                                  ],
                                },
                                tickets: {
                                  ticket_values: {
                                    values: {
                                      buckets: [
                                        { key: "DCI-1234", doc_count: 4 },
                                      ],
                                    },
                                  },
                                  defect_type_values: {
                                    values: {
                                      buckets: [
                                        { key: "product", doc_count: 4 },
                                      ],
                                    },
                                  },
                                },
                              },
                              {
                                key: "testcase 2",
                                doc_count: 2,
                                actions: {
                                  buckets: [{ key: "failure", doc_count: 2 }],
                                },
                              },
                            ],
                          },
                        },
                      ],
                    },
                  },
                },
              ],
            },
          },
        },
      ],
    },
  },
};

describe("parseTestsAggregations", () => {
  test("no data", () => {
    expect(parseTestsAggregations(undefined)).toEqual([]);
  });

  test("build one entry per test case with its status counts", () => {
    const entries = parseTestsAggregations(aggregations);
    expect(entries).toEqual([
      {
        id: "testsuite|test 2|class1|testcase 1",
        testsuiteName: "testsuite",
        filename: "test 2",
        classname: "class1",
        name: "testcase 1",
        tickets: ["DCI-1234"],
        defectTypes: ["product"],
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
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 0,
        },
      },
    ]);
  });

  test("unknown actions are ignored", () => {
    const entries = parseTestsAggregations({
      files: {
        filenames: {
          buckets: [
            {
              key: "test 2",
              doc_count: 1,
              testsuites: {
                testsuite_names: {
                  buckets: [
                    {
                      key: "testsuite",
                      doc_count: 1,
                      testcases: {
                        classnames: {
                          buckets: [
                            {
                              key: "class1",
                              doc_count: 1,
                              testcase_names: {
                                buckets: [
                                  {
                                    key: "testcase 1",
                                    doc_count: 1,
                                    actions: {
                                      buckets: [
                                        { key: "unknown", doc_count: 1 },
                                      ],
                                    },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
      },
    });
    expect(entries).toEqual([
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
          success: 0,
          failure: 0,
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 0,
        },
      },
    ]);
  });

  test("the aggregation body chains the nested terms", () => {
    expect(testsAggs.aggs.files.nested).toEqual({ path: "tests" });
    expect(testsAggs.aggs.files.aggs.filenames.aggs.testsuites.nested).toEqual({
      path: "tests.testsuites",
    });
    expect(
      testsAggs.aggs.files.aggs.filenames.aggs.testsuites.aggs.testsuite_names
        .aggs.testcases.nested,
    ).toEqual({ path: "tests.testsuites.testcases" });
    expect(
      testsAggs.aggs.files.aggs.filenames.aggs.testsuites.aggs.testsuite_names
        .aggs.testcases.aggs.classnames.aggs.testcase_names.aggs.actions.terms
        .field,
    ).toEqual("tests.testsuites.testcases.action");
    expect(
      testsAggs.aggs.files.aggs.filenames.aggs.testsuites.aggs.testsuite_names
        .aggs.testcases.aggs.classnames.aggs.testcase_names.aggs.tickets.nested,
    ).toEqual({ path: "tests.testsuites.testcases.properties" });
    expect(
      testsAggs.aggs.files.aggs.filenames.aggs.testsuites.aggs.testsuite_names
        .aggs.testcases.aggs.classnames.aggs.testcase_names.aggs.tickets.aggs
        .ticket_values.filter.term,
    ).toEqual({ "tests.testsuites.testcases.properties.name": "ticket" });
    expect(
      testsAggs.aggs.files.aggs.filenames.aggs.testsuites.aggs.testsuite_names
        .aggs.testcases.aggs.classnames.aggs.testcase_names.aggs.tickets.aggs
        .defect_type_values.filter.term,
    ).toEqual({
      "tests.testsuites.testcases.properties.name": "defect-type",
    });
  });
});

describe("parseTestsAggregations with ignored test cases", () => {
  test("move the failures of an ignored test case to the ignored count", () => {
    const entries = parseTestsAggregations({
      files: {
        filenames: {
          buckets: [
            {
              key: "test 2",
              doc_count: 2,
              testsuites: {
                testsuite_names: {
                  buckets: [
                    {
                      key: "testsuite",
                      doc_count: 2,
                      testcases: {
                        classnames: {
                          buckets: [
                            {
                              key: "class1",
                              doc_count: 2,
                              testcase_names: {
                                buckets: [
                                  {
                                    key: "testcase 1",
                                    doc_count: 2,
                                    actions: {
                                      buckets: [
                                        { key: "failure", doc_count: 2 },
                                      ],
                                    },
                                    tickets: {
                                      ignored_values: {
                                        values: {
                                          buckets: [
                                            { key: "true", doc_count: 2 },
                                          ],
                                        },
                                      },
                                    },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
      },
    });
    expect(entries).toHaveLength(1);
    expect(entries[0].ignored).toBe(true);
    expect(entries[0].stats.failure).toEqual(0);
    expect(entries[0].stats.error).toEqual(0);
    expect(entries[0].stats.ignored).toEqual(2);
  });
});
