import type { IAnalyticsTestsJob, ITestCaseActionType } from "types";

export type TestCaseResult = ITestCaseActionType | "absent";

export type TestcaseEntry = {
  testsuiteName: string;
  classname: string;
  filename: string;
  name: string;
  id: string;
  tickets: string[];
  defectTypes: string[];
  ignored: boolean;
  jobs: {
    id: string;
    created_at: string;
    fileId: string | null;
    status: TestCaseResult;
  }[];
};

export function getPropertyValues(
  properties: { name: string; value: string }[] | undefined,
  propertyName: string,
) {
  return (properties ?? [])
    .filter(
      (property) =>
        property.name === propertyName && property.value !== "",
    )
    .map((property) => property.value);
}

export function analyseTests(jobs: IAnalyticsTestsJob[]): TestcaseEntry[] {
  const jobMeta = jobs.map(({ id, created_at }) => ({ id, created_at }));
  const jobKeyFileIds: Record<string, { [key: string]: string }> = {};
  const testcaseMap: Record<
    string,
    {
      testsuiteName: string;
      filename: string;
      classname: string;
      name: string;
      tickets: Set<string>;
      defectTypes: Set<string>;
      ignored: boolean;
      jobStatuses: Record<string, TestCaseResult>;
    }
  > = {};

  for (const job of jobs) {
    const jobId = job.id;
    for (const test of job.tests ?? []) {
      const fileId = test.file_id;
      const filename = test.name;
      for (const suite of test.testsuites ?? []) {
        const testsuiteName = suite.name;
        for (const testcase of suite.testcases ?? []) {
          const classname = testcase.classname;
          const name = testcase.name;
          const key = `${testsuiteName}|${filename}|${classname}|${name}`;
          if (!testcaseMap[key]) {
            testcaseMap[key] = {
              testsuiteName,
              filename,
              classname,
              name,
              tickets: new Set<string>(),
              defectTypes: new Set<string>(),
              ignored: false,
              jobStatuses: {},
            };
          }
          for (const ticket of getPropertyValues(
            testcase.properties,
            "ticket",
          )) {
            testcaseMap[key].tickets.add(ticket);
          }
          for (const defectType of getPropertyValues(
            testcase.properties,
            "defect-type",
          )) {
            testcaseMap[key].defectTypes.add(defectType);
          }
          if (getPropertyValues(testcase.properties, "ignored").length > 0) {
            testcaseMap[key].ignored = true;
          }
          if (!jobKeyFileIds[jobId]) {
            jobKeyFileIds[jobId] = {};
          }
          jobKeyFileIds[jobId][key] = fileId;
          testcaseMap[key].jobStatuses[jobId] = testcase.action;
        }
      }
    }
  }

  return Object.entries(testcaseMap).map(([key, entry]) => ({
    id: key,
    filename: entry.filename,
    classname: entry.classname,
    name: entry.name,
    testsuiteName: entry.testsuiteName,
    tickets: [...entry.tickets],
    defectTypes: [...entry.defectTypes],
    ignored: entry.ignored,
    jobs: jobMeta.map(({ id, created_at }) => ({
      id,
      created_at,
      fileId: jobKeyFileIds[id]?.[key] ?? null,
      status: entry.jobStatuses[id] ?? "absent",
    })),
  }));
}

export type TestcaseIdentity = Pick<
  TestcaseEntry,
  "testsuiteName" | "filename" | "classname" | "name"
>;

// the identity fields are joined with | in the id, in the
// testsuiteName|filename|classname|name order
export function parseTestcaseId(id: string): TestcaseIdentity | null {
  const parts = id.split("|");
  if (parts.length < 4) {
    return null;
  }
  return {
    testsuiteName: parts[0],
    filename: parts.slice(1, -2).join("|"),
    classname: parts[parts.length - 2],
    name: parts[parts.length - 1],
  };
}

/**
 * Build the analytics jobs query returning only the jobs executing the given
 * test case. The chained nested conditions keep the file, the test suite, the
 * class name and the test case name in the same nested documents. Returns
 * null when the identity contains a single quote, which cannot be escaped in
 * the query syntax: the caller should then query without the test case
 * filter.
 */
export function buildTestcaseJobsQuery(
  query: string,
  identity: TestcaseIdentity,
): string | null {
  const values = [
    identity.testsuiteName,
    identity.filename,
    identity.classname,
    identity.name,
  ];
  if (values.some((value) => value.includes("'"))) {
    return null;
  }
  const [testsuiteName, filename, classname, name] = values;
  const testcaseFilter = [
    `(tests.name='${filename}')`,
    `(tests.testsuites.name='${testsuiteName}')`,
    `(tests.testsuites.testcases.classname='${classname}')`,
    `(tests.testsuites.testcases.name='${name}')`,
  ].join(" and ");
  if (query === "") {
    return testcaseFilter;
  }
  return `(${query}) and (${testcaseFilter})`;
}
