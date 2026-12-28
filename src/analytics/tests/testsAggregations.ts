import {
  computeSuccessRate,
  moveIgnoredFailures,
  type TestcaseAggregateEntry,
} from "./testsExplorer";

export type { TestcaseAggregateEntry } from "./testsExplorer";

// maximum number of buckets returned by each terms aggregation level: bigger
// result sets are truncated
const maxFilenames = 1000;
const maxTestsuiteNames = 2000;
const maxClassnames = 5000;
const maxTestcaseNames = 10000;
const maxTicketsPerTestcase = 10;

// chained nested terms aggregations over tests -> testsuites -> testcases
// to get the number of runs per status for each test case
export const testsAggs = {
  aggs: {
    files: {
      nested: { path: "tests" },
      aggs: {
        filenames: {
          terms: { field: "tests.name", size: maxFilenames },
          aggs: {
            testsuites: {
              nested: { path: "tests.testsuites" },
              aggs: {
                testsuite_names: {
                  terms: {
                    field: "tests.testsuites.name",
                    size: maxTestsuiteNames,
                  },
                  aggs: {
                    testcases: {
                      nested: { path: "tests.testsuites.testcases" },
                      aggs: {
                        classnames: {
                          terms: {
                            field: "tests.testsuites.testcases.classname",
                            size: maxClassnames,
                          },
                          aggs: {
                            testcase_names: {
                              terms: {
                                field: "tests.testsuites.testcases.name",
                                size: maxTestcaseNames,
                              },
                              aggs: {
                                actions: {
                                  terms: {
                                    field:
                                      "tests.testsuites.testcases.action",
                                  },
                                },
                                tickets: {
                                  nested: {
                                    path: "tests.testsuites.testcases.properties",
                                  },
                                  aggs: {
                                    ticket_values: {
                                      filter: {
                                        term: {
                                          "tests.testsuites.testcases.properties.name":
                                            "ticket",
                                        },
                                      },
                                      aggs: {
                                        values: {
                                          terms: {
                                            field:
                                              "tests.testsuites.testcases.properties.value",
                                            size: maxTicketsPerTestcase,
                                          },
                                        },
                                      },
                                    },
                                    defect_type_values: {
                                      filter: {
                                        term: {
                                          "tests.testsuites.testcases.properties.name":
                                            "defect-type",
                                        },
                                      },
                                      aggs: {
                                        values: {
                                          terms: {
                                            field:
                                              "tests.testsuites.testcases.properties.value",
                                            size: maxTicketsPerTestcase,
                                          },
                                        },
                                      },
                                    },
                                    ignored_values: {
                                      filter: {
                                        term: {
                                          "tests.testsuites.testcases.properties.name":
                                            "ignored",
                                        },
                                      },
                                      aggs: {
                                        values: {
                                          terms: {
                                            field:
                                              "tests.testsuites.testcases.properties.value",
                                            size: maxTicketsPerTestcase,
                                          },
                                        },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

export interface ITestsAggregations {
  files: {
    filenames: {
      buckets: IFileBucket[];
    };
  };
}

interface ITermsBucket {
  key: string;
  doc_count: number;
}

interface IFileBucket extends ITermsBucket {
  testsuites: {
    testsuite_names: {
      buckets: Array<
        ITermsBucket & {
          testcases: {
            classnames: {
              buckets: Array<
                ITermsBucket & {
                  testcase_names: {
                    buckets: Array<
                      ITermsBucket & {
                        actions: { buckets: ITermsBucket[] };
                        tickets?: {
                          ticket_values?: {
                            values?: { buckets: ITermsBucket[] };
                          };
                          defect_type_values?: {
                            values?: { buckets: ITermsBucket[] };
                          };
                          ignored_values?: {
                            values?: { buckets: ITermsBucket[] };
                          };
                        };
                      }
                    >;
                  };
                }
              >;
            };
          };
        }
      >;
    };
  };
}

export function parseTestsAggregations(
  aggregations: ITestsAggregations | undefined,
): TestcaseAggregateEntry[] {
  const entries: TestcaseAggregateEntry[] = [];
  if (aggregations === undefined) {
    return entries;
  }
  for (const fileBucket of aggregations.files.filenames.buckets) {
    const filename = fileBucket.key;
    for (const testsuiteBucket of fileBucket.testsuites.testsuite_names
      .buckets) {
      const testsuiteName = testsuiteBucket.key;
      for (const classnameBucket of testsuiteBucket.testcases.classnames
        .buckets) {
        const classname = classnameBucket.key;
        for (const testcaseBucket of classnameBucket.testcase_names.buckets) {
          const name = testcaseBucket.key;
          const counts = {
            success: 0,
            failure: 0,
            error: 0,
            skipped: 0,
            ignored: 0,
          };
          for (const actionBucket of testcaseBucket.actions.buckets) {
            if (actionBucket.key in counts) {
              counts[actionBucket.key as keyof typeof counts] =
                actionBucket.doc_count;
            }
          }
          const tickets = (
            testcaseBucket.tickets?.ticket_values?.values?.buckets ?? []
          )
            .map((ticketBucket) => ticketBucket.key)
            .filter((ticket) => ticket !== "");
          const defectTypes = (
            testcaseBucket.tickets?.defect_type_values?.values?.buckets ?? []
          )
            .map((defectTypeBucket) => defectTypeBucket.key)
            .filter((defectType) => defectType !== "");
          const ignored = (
            testcaseBucket.tickets?.ignored_values?.values?.buckets ?? []
          ).some((ignoredBucket) => ignoredBucket.key !== "");
          moveIgnoredFailures(counts, ignored);
          entries.push({
            id: `${testsuiteName}|${filename}|${classname}|${name}`,
            testsuiteName,
            filename,
            classname,
            name,
            tickets,
            defectTypes,
            ignored,
            stats: { ...counts, successRate: computeSuccessRate(counts) },
          });
        }
      }
    }
  }
  return entries;
}
