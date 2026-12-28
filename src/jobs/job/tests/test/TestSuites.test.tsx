import { renderWithProviders } from "__tests__/renders";
import TestSuites from "./TestSuites";
import type { IGetJunitTestSuites } from "types";
import { within } from "@testing-library/react";

const junit: IGetJunitTestSuites = {
  job: { id: "aba4d42e-1f5e-4a17-b458-d375c2b4ee0d", name: "job-1" },
  previous_job: null,
  testsuites: [
    {
      additions: 0,
      deletions: 0,
      unchanged: 0,
      errors: 0,
      failures: 2,
      id: 0,
      name: "suite 1",
      skipped: 0,
      success: 1,
      successfixes: 0,
      regressions: 0,
      testcases: [
        {
          action: "success",
          state: "UNCHANGED",
          classname: "myclass",
          message: null,
          name: "test_passed",
          properties: [],
          stderr: null,
          stdout: null,
          time: 10,
          type: "junit",
          value: "",
        },
        {
          action: "failure",
          state: "UNCHANGED",
          classname: "myclass",
          message: "known issue",
          name: "test_failed_with_ticket",
          properties: [
            { name: "ticket", value: "TEST-1" },
            { name: "defect-type", value: "environment" },
          ],
          stderr: null,
          stdout: null,
          time: 10,
          type: "junit",
          value: "",
        },
        {
          action: "failure",
          state: "UNCHANGED",
          classname: "myclass",
          message: null,
          name: "test_failed_without_ticket",
          properties: [],
          stderr: null,
          stdout: null,
          time: 10,
          type: "junit",
          value: "",
        },
        {
          action: "failure",
          state: "UNCHANGED",
          classname: "myclass",
          message: null,
          name: "test_failed_ignored",
          properties: [{ name: "ignored", value: "true" }],
          stderr: null,
          stdout: null,
          time: 10,
          type: "junit",
          value: "",
        },
      ],
      tests: 4,
      time: 30,
      properties: [],
    },
  ],
};

test("Should display a Tracked box with the number of failed tests with a ticket", async () => {
  const { findByText } = renderWithProviders(<TestSuites junit={junit} />);

  const trackedBox = (await findByText("Tracked")).closest("div")!
    .parentElement!;
  expect(within(trackedBox).getByText("1")).toBeInTheDocument();
  expect(await findByText("test_failed_with_ticket")).toBeInTheDocument();
});

test("Should exclude the ignored test cases from the failed tests count", async () => {
  const { findAllByText } = renderWithProviders(<TestSuites junit={junit} />);

  const failedBox = (await findAllByText("Failed"))[0].closest("div")!
    .parentElement!;
  // 3 failures in the junit file but one is ignored
  expect(within(failedBox).getByText("2")).toBeInTheDocument();

  // the summary box and the yellow label of the ignored test case row
  const ignoredElements = await findAllByText("Ignored");
  expect(ignoredElements).toHaveLength(2);
  const ignoredBox = ignoredElements[0].closest("div")!.parentElement!;
  expect(within(ignoredBox).getByText("1")).toBeInTheDocument();
  expect(await findAllByText("test_failed_ignored")).toHaveLength(1);
});
