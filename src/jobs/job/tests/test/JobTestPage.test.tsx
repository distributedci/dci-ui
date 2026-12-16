import { renderWithProviders } from "__tests__/renders";
import { server } from "__tests__/node";
import { JobProvider } from "../../jobContext";
import JobTestPage from "./JobTestPage";
import type { IGetJunitTestSuites, ITest } from "types";
import { HttpResponse, http } from "msw";
import { Route, Routes } from "react-router";

const job_id = "aba4d42e-1f5e-4a17-b458-d375c2b4ee0d";
const file_id = "8e5f0b25-df58-4fc3-bf95-7cef9689cfb3";

const junit: IGetJunitTestSuites = {
  job: { id: job_id, name: "certsuite-green" },
  previous_job: null,
  testsuites: [
    {
      additions: 1,
      deletions: 0,
      unchanged: 0,
      errors: 0,
      failures: 0,
      id: 0,
      name: "certsuite",
      skipped: 0,
      success: 1,
      successfixes: 0,
      regressions: 0,
      testcases: [
        {
          action: "success",
          state: "UNCHANGED",
          classname: "certsuite",
          message: null,
          name: "test_certification",
          stderr: null,
          stdout: null,
          time: 10,
          type: "junit",
          value: "",
        },
      ],
      tests: 1,
      time: 10,
      properties: [],
    },
  ],
};

function mockJobEndpoints(results: ITest[]) {
  server.use(
    http.get(`https://api.distributed-ci.io/api/v1/jobs/${job_id}`, () =>
      HttpResponse.json({
        job: { id: job_id, name: "certsuite-green", files: [] },
      }),
    ),
    http.get(
      `https://api.distributed-ci.io/api/v1/jobs/${job_id}/results`,
      () => HttpResponse.json({ results }),
    ),
    http.get(
      `https://api.distributed-ci.io/api/v1/jobs/${job_id}/jobstates`,
      () => HttpResponse.json({ jobstates: [] }),
    ),
    http.get(
      `https://api.distributed-ci.io/api/v1/files/${file_id}/junit`,
      () => HttpResponse.json(junit),
    ),
  );
}

function renderJobTestPage() {
  return renderWithProviders(
    <Routes>
      <Route
        path="/jobs/:job_id/tests/:file_id"
        element={
          <JobProvider>
            <JobTestPage />
          </JobProvider>
        }
      />
    </Routes>,
    { initialEntries: [`/jobs/${job_id}/tests/${file_id}`] },
  );
}

test("Should display the name of the test file instead of its id", async () => {
  const result: ITest = {
    errors: 0,
    failures: 0,
    file_id,
    name: "certsuite-tests_junit",
    regressions: 0,
    skips: 0,
    success: 1,
    successfixes: 0,
    time: 10,
    total: 1,
  };
  mockJobEndpoints([result]);
  const { findByText, queryByText } = renderJobTestPage();

  expect(
    await findByText("Test suites for certsuite-tests_junit"),
  ).toBeInTheDocument();
  expect(
    queryByText(`Test suites for file id: ${file_id}`),
  ).not.toBeInTheDocument();
  expect(await findByText("test_certification")).toBeInTheDocument();
});

test("Should display the file id when it is not in the job results", async () => {
  mockJobEndpoints([]);
  const { findByText } = renderJobTestPage();

  expect(
    await findByText(`Test suites for ${file_id}`),
  ).toBeInTheDocument();
});

test("Should display the test name in the not found message", async () => {
  mockJobEndpoints([
    {
      errors: 0,
      failures: 0,
      file_id,
      name: "certsuite-tests_junit",
      regressions: 0,
      skips: 0,
      success: 1,
      successfixes: 0,
      time: 10,
      total: 1,
    },
  ]);
  server.use(
    http.get(
      `https://api.distributed-ci.io/api/v1/files/${file_id}/junit`,
      () => new HttpResponse(null, { status: 404 }),
    ),
  );
  const { findByText } = renderJobTestPage();

  expect(
    await findByText("There is no junit file for certsuite-tests_junit"),
  ).toBeInTheDocument();
});

test("Should display the file id when it is an unknown file", async () => {
  mockJobEndpoints([]);
  server.use(
    http.get(
      `https://api.distributed-ci.io/api/v1/files/${file_id}/junit`,
      () => new HttpResponse(null, { status: 404 }),
    ),
  );
  const { findByText, queryByText } = renderJobTestPage();

  expect(
    await findByText(`There is no junit file for ${file_id}`),
  ).toBeInTheDocument();
  expect(queryByText(/Test suites for/)).not.toBeInTheDocument();
});
