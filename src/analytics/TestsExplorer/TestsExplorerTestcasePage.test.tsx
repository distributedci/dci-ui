import { screen } from "@testing-library/react";
import { renderWithProviders } from "__tests__/renders";
import type { IAnalyticsTestsJob } from "types";
import { analyticsTwoJobs } from "analytics/analyticsTestData";
import { analyseTests } from "analytics/tests/testsAnalysis";
import { withTestcaseStats } from "analytics/tests/testsExplorer";
import { TestcaseDetails } from "./TestsExplorerTestcasePage";

const jobs: IAnalyticsTestsJob[] = [
  {
    ...analyticsTwoJobs[1],
    tests: [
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
                properties: [
                  { name: "ticket", value: "DCI-1234" },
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

function renderTestcaseDetails() {
  const [testcase] = withTestcaseStats(analyseTests(jobs));
  return renderWithProviders(
    <TestcaseDetails testcase={testcase} jobs={jobs} />,
  );
}

describe("TestcaseDetails", () => {
  test("displays the test case identity and its stats", () => {
    renderTestcaseDetails();

    expect(screen.getByText("testcase 1")).toBeInTheDocument();
    expect(screen.getByText("class1")).toBeInTheDocument();
    expect(screen.getByText("testsuite")).toBeInTheDocument();
    expect(screen.getByText("test 2")).toBeInTheDocument();
    expect(screen.getAllByText("1")).toHaveLength(2);
    expect(screen.getByText("50%")).toBeInTheDocument();
    // last status chip and legend
    expect(screen.getAllByText("failure")).toHaveLength(2);
    expect(screen.getByText("success")).toBeInTheDocument();
  });

  test("displays the Jira link of the ticket of the failed test case", () => {
    renderTestcaseDetails();

    expect(screen.getByText("Ticket")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "DCI-1234" });
    expect(link).toHaveAttribute(
      "href",
      "https://redhat.atlassian.net/browse/DCI-1234",
    );
    expect(link).toHaveAttribute("title", "Product defect - DCI-1234");
  });

  test("displays an ignored test case with its yellow status", () => {
    const [testcase] = withTestcaseStats(analyseTests(jobs));
    const { container } = renderWithProviders(
      <TestcaseDetails
        testcase={{
          ...testcase,
          ignored: true,
          stats: {
            ...testcase.stats,
            failure: 0,
            ignored: testcase.stats.failure + testcase.stats.error,
          },
        }}
        jobs={jobs}
      />,
    );

    expect(screen.getByText("Ignored")).toBeInTheDocument();
    // the yellow ignored count label
    expect(container.querySelectorAll(".pf-m-yellow")).toHaveLength(1);
    // the last status chip and the legend
    expect(screen.getAllByText("ignored")).toHaveLength(2);
  });

  test("displays a pie chart per topic of the default grouping", () => {
    renderTestcaseDetails();

    expect(screen.getByText("Topic 1")).toBeInTheDocument();
    expect(screen.getByText("Topic 2")).toBeInTheDocument();
    expect(screen.getByText("Topic name")).toBeInTheDocument();
  });

  test("displays a link to the per job test case page", () => {
    renderTestcaseDetails();

    const link = screen.getByRole("link", {
      name: /Status: success/,
    });
    expect(link).toHaveAttribute(
      "href",
      `/jobs/${analyticsTwoJobs[1].id}/tests/84635f7f-ad47-4793-8769-0eb46c160640?testcase=testcase 1`,
    );
  });
});
