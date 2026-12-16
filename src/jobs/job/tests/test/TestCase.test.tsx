import { render } from "__tests__/renders";
import TestCase, {
  getTestCaseProperty,
  getTicketUrl,
  TestCaseTicket,
} from "./TestCase";
import type { ITestCase, ITestCaseProperty } from "types";
import { Table, Tbody } from "@patternfly/react-table";

function buildTestCase(properties: ITestCaseProperty[]): ITestCase {
  return {
    action: "failure",
    state: "UNCHANGED",
    classname: "certsuite",
    message: null,
    name: "test_certification",
    properties,
    stderr: null,
    stdout: null,
    time: 10,
    type: "junit",
    value: "",
  };
}

test("getTestCaseProperty returns the value of a property", () => {
  const testcase = buildTestCase([
    { name: "ticket", value: "CNF-29903" },
    { name: "defect-type", value: "product" },
  ]);
  expect(getTestCaseProperty(testcase, "ticket")).toBe("CNF-29903");
  expect(getTestCaseProperty(testcase, "defect-type")).toBe("product");
  expect(getTestCaseProperty(testcase, "unknown")).toBeNull();
});

test("getTicketUrl returns the Jira url of a ticket", () => {
  expect(getTicketUrl("CNF-29903")).toBe(
    "https://redhat.atlassian.net/browse/CNF-29903",
  );
});

test.each([
  ["product", "Product defect - CNF-29903"],
  ["environment", "Environment issue - CNF-29903"],
  ["automation", "Automation issue - CNF-29903"],
])(
  "Should display a link to the Jira ticket for a %s defect",
  (defectType, expectedTitle) => {
    const { getByText } = render(
      <TestCaseTicket
        testcase={buildTestCase([
          { name: "ticket", value: "CNF-29903" },
          { name: "defect-type", value: defectType },
        ])}
      />,
    );
    const link = getByText("CNF-29903").closest("a");
    expect(link).toHaveAttribute(
      "href",
      "https://redhat.atlassian.net/browse/CNF-29903",
    );
    expect(link).toHaveAttribute("title", expectedTitle);
  },
);

test("Should display a ticket without a known defect type", () => {
  const { getByText } = render(
    <TestCaseTicket
      testcase={buildTestCase([{ name: "ticket", value: "CNF-29903" }])}
    />,
  );
  const link = getByText("CNF-29903").closest("a");
  expect(link).toHaveAttribute(
    "href",
    "https://redhat.atlassian.net/browse/CNF-29903",
  );
  expect(link).toHaveAttribute("title", "CNF-29903");
});

test("Should display a defect type without a ticket", () => {
  const { getByText, queryByText } = render(
    <TestCaseTicket
      testcase={buildTestCase([
        { name: "defect-type", value: "environment" },
      ])}
    />,
  );
  expect(getByText("environment")).toBeInTheDocument();
  expect(queryByText(/atlassian/)).not.toBeInTheDocument();
});

test("Should not display anything without ticket or defect type", () => {
  const { container } = render(
    <TestCaseTicket testcase={buildTestCase([])} />,
  );
  expect(container.innerHTML).toBe("");
});

test("Should display the ticket column in a test case row", () => {
  const { container, getByText } = render(
    <Table>
      <Tbody>
        <TestCase
          testcase={buildTestCase([
            { name: "ticket", value: "CNF-29903" },
            { name: "defect-type", value: "product" },
          ])}
          index={0}
          expand={() => undefined}
        />
      </Tbody>
    </Table>,
  );
  expect(getByText("CNF-29903")).toBeInTheDocument();
  expect(
    container.querySelector(
      'a[href="https://redhat.atlassian.net/browse/CNF-29903"]',
    ),
  ).not.toBeNull();
});
