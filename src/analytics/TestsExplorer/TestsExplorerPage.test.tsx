import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "__tests__/renders";
import type { TestcaseAggregateEntry } from "analytics/tests/testsExplorer";
import { TestsExplorerTable } from "./TestsExplorerPage";

const tests: TestcaseAggregateEntry[] = [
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

function getTestcaseRows() {
  return screen
    .getAllByRole("row")
    .filter((row) => within(row).queryByText(/testcase \d/) !== null);
}

describe("TestsExplorerTable", () => {
  test("displays the aggregate columns sorted by failure desc", () => {
    renderWithProviders(<TestsExplorerTable tests={tests} />);

    const rows = getTestcaseRows();
    expect(rows).toHaveLength(2);

    // testcase 2 failed in the 2 jobs so it comes first
    expect(within(rows[0]).getByText("testcase 2")).toBeInTheDocument();
    expect(within(rows[0]).getByText("2")).toBeInTheDocument();
    expect(within(rows[0]).getByText("0%")).toBeInTheDocument();

    expect(within(rows[1]).getByText("testcase 1")).toBeInTheDocument();
    expect(within(rows[1]).getAllByText("1")).toHaveLength(2);
    expect(within(rows[1]).getByText("50%")).toBeInTheDocument();
  });

  test("displays the global stats of the displayed test cases", () => {
    const { container } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    expect(screen.getByText("Test cases")).toBeInTheDocument();
    // 2 test cases, 4 runs: 1 success, 3 failures
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("Displayed test cases")).toBeInTheDocument();
    expect(screen.getByText("4 runs")).toBeInTheDocument();
    // the description list term and the table column header
    expect(screen.getAllByText("Ignored")).toHaveLength(2);
    // the page navigator is displayed at the top and at the bottom
    expect(container.querySelectorAll(".pf-v6-c-pagination")).toHaveLength(2);
  });

  test("moves the failures of an ignored test case out of the failed counts", () => {
    const testCases: TestcaseAggregateEntry[] = [
      {
        ...tests[0],
        ignored: true,
        stats: { ...tests[0].stats, failure: 0, ignored: 1 },
      },
      tests[1],
    ];
    const { container } = renderWithProviders(
      <TestsExplorerTable tests={testCases} />,
    );

    // the yellow ignored labels: the global stats line and the test case row
    expect(container.querySelectorAll(".pf-m-yellow")).toHaveLength(2);
  });

  test("groups the global stats pies by test suite when selecting the key", async () => {
    const { user } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    await user.click(screen.getByRole("button", { name: "Select a value" }));
    await user.click(screen.getByRole("option", { name: "Test suite" }));

    // the single overall pie is replaced by one pie per test suite
    expect(screen.queryByText("Displayed test cases")).not.toBeInTheDocument();
    // 1 pie name + 2 test suite table cells
    expect(screen.getAllByText("testsuite")).toHaveLength(3);
    expect(screen.getByText("4 runs")).toBeInTheDocument();
  });

  test("displays a link to the test case subpage", () => {
    renderWithProviders(<TestsExplorerTable tests={tests} />);

    const link = screen.getByRole("link", { name: "testcase 1" });
    expect(link).toHaveAttribute(
      "href",
      "/analytics/tests_explorer/testsuite%7Ctest%202%7Cclass1%7Ctestcase%201",
    );
  });

  test("keeps the search and filter parameters in the subpage link", () => {
    renderWithProviders(<TestsExplorerTable tests={tests} />, {
      initialEntries: ["/?query=topic.name%3DOCP&filter=testcase%201"],
    });

    const link = screen.getByRole("link", { name: "testcase 1" });
    expect(link).toHaveAttribute(
      "href",
      "/analytics/tests_explorer/testsuite%7Ctest%202%7Cclass1%7Ctestcase%201?query=topic.name%3DOCP&filter=testcase+1",
    );
  });

  test("displays the Jira link of the ticket of a failed test case", () => {
    const testsWithTickets: TestcaseAggregateEntry[] = [
      { ...tests[0], tickets: ["DCI-1234"], defectTypes: ["product"] },
      {
        ...tests[1],
        stats: {
          success: 2,
          failure: 0,
          error: 0,
          skipped: 0,
          ignored: 0,
          successRate: 100,
        },
        tickets: ["DCI-5678"],
        defectTypes: [],
        ignored: false,
      },
    ];
    renderWithProviders(<TestsExplorerTable tests={testsWithTickets} />);

    // the ticket is displayed for the failed test case only, with the
    // product defect convention of the per job test case page
    const link = screen.getByRole("link", { name: "DCI-1234" });
    expect(link).toHaveAttribute(
      "href",
      "https://redhat.atlassian.net/browse/DCI-1234",
    );
    expect(link).toHaveAttribute("title", "Product defect - DCI-1234");
    expect(
      screen.queryByRole("link", { name: "DCI-5678" }),
    ).not.toBeInTheDocument();
  });

  test("displays the defect type of a failed test case without ticket", () => {
    renderWithProviders(
      <TestsExplorerTable
        tests={[{ ...tests[0], tickets: [], defectTypes: ["environment"] }]}
      />,
    );

    expect(screen.getByTitle("Environment issue")).toHaveTextContent(
      "environment",
    );
  });

  test("displays the tracked failures percentage of the displayed test cases", () => {
    renderWithProviders(
      <TestsExplorerTable
        tests={[{ ...tests[0], tickets: ["DCI-1234"] }, tests[1]]}
      />,
    );

    // 3 failed runs in total, 1 of them on the test case with a ticket
    expect(screen.getByText("Tracked failures")).toBeInTheDocument();
    expect(screen.getByText("1 / 3 (33%)")).toBeInTheDocument();
  });

  test("sorts by failure asc when clicking on the Failure column", async () => {
    const { user } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    await user.click(screen.getByRole("button", { name: "Failure" }));

    const rows = getTestcaseRows();
    expect(within(rows[0]).getByText("testcase 1")).toBeInTheDocument();
    expect(within(rows[1]).getByText("testcase 2")).toBeInTheDocument();
  });

  test("sorts by test case name asc when clicking on the Test case column", async () => {
    const { user } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    await user.click(screen.getByRole("button", { name: "Test case" }));

    const rows = getTestcaseRows();
    expect(within(rows[0]).getByText("testcase 1")).toBeInTheDocument();
    expect(within(rows[1]).getByText("testcase 2")).toBeInTheDocument();
  });

  test("filters the test cases by name after the debounce", async () => {
    const { user } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    await user.type(
      screen.getByPlaceholderText(
        "Filter by file name, class name or testcase",
      ),
      "testcase 1",
    );

    const rows = await waitFor(
      () => {
        const filteredRows = getTestcaseRows();
        expect(filteredRows).toHaveLength(1);
        return filteredRows;
      },
      { timeout: 3000 },
    );
    expect(within(rows[0]).getByText("testcase 1")).toBeInTheDocument();
    // the global stats follow the filter: 1 success out of 2 runs
    expect(screen.getAllByText("50%")).toHaveLength(2);
  });

  test("displays a message when the filter matches no test case", async () => {
    const { user } = renderWithProviders(<TestsExplorerTable tests={tests} />);

    await user.type(
      screen.getByPlaceholderText(
        "Filter by file name, class name or testcase",
      ),
      "doesnotexist",
    );

    expect(
      await screen.findByText(
        "There is no testcase matching your search.",
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
  });
});
