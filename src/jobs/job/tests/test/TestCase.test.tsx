import { render } from "__tests__/renders";
import TestCase, {
  isIgnoredTest,
  getTestCaseProperty,
  getTicketUrl,
  countTrackedTests,
  TestCaseTicket,
} from "./TestCase";
import type { ITestCase, ITestCaseProperty } from "types";
import { Table, Tbody } from "@patternfly/react-table";

function buildTestCase(properties: ITestCaseProperty[]): ITestCase {
  return {
    action: "failure",
    state: "UNCHANGED",
    classname: "myclass",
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
    { name: "ticket", value: "TEST-1" },
    { name: "defect-type", value: "product" },
  ]);
  expect(getTestCaseProperty(testcase, "ticket")).toBe("TEST-1");
  expect(getTestCaseProperty(testcase, "defect-type")).toBe("product");
  expect(getTestCaseProperty(testcase, "unknown")).toBeNull();
});

test("getTicketUrl returns the Jira url of a ticket", () => {
  expect(getTicketUrl("TEST-1")).toBe(
    "https://redhat.atlassian.net/browse/TEST-1",
  );
});

test.each([
  [["failure"], [{ name: "ticket", value: "TEST-1" }], 1],
  [["error"], [{ name: "ticket", value: "TEST-1" }], 1],
  [["success"], [{ name: "ticket", value: "TEST-1" }], 0],
  [["skipped"], [{ name: "ticket", value: "TEST-1" }], 0],
  [["failure"], [], 0],
  [["failure"], [{ name: "defect-type", value: "product" }], 0],
])(
  "countTrackedTests counts %s tests with %j as %s",
  (action, properties, expected) => {
    const testcase = {
      ...buildTestCase(properties),
      action: action[0] as ITestCase["action"],
    };
    expect(countTrackedTests([testcase])).toBe(expected);
  },
);

test.each([
  ["product", "Product defect - TEST-1"],
  ["environment", "Environment issue - TEST-1"],
  ["automation", "Automation issue - TEST-1"],
])(
  "Should display a link to the Jira ticket for a %s defect",
  (defectType, expectedTitle) => {
    const { getByText } = render(
      <TestCaseTicket
        testcase={buildTestCase([
          { name: "ticket", value: "TEST-1" },
          { name: "defect-type", value: defectType },
        ])}
      />,
    );
    const link = getByText("TEST-1").closest("a");
    expect(link).toHaveAttribute(
      "href",
      "https://redhat.atlassian.net/browse/TEST-1",
    );
    expect(link).toHaveAttribute("title", expectedTitle);
  },
);

test("Should display a ticket without a known defect type", () => {
  const { getByText } = render(
    <TestCaseTicket
      testcase={buildTestCase([{ name: "ticket", value: "TEST-1" }])}
    />,
  );
  const link = getByText("TEST-1").closest("a");
  expect(link).toHaveAttribute(
    "href",
    "https://redhat.atlassian.net/browse/TEST-1",
  );
  expect(link).toHaveAttribute("title", "TEST-1");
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
            { name: "ticket", value: "TEST-1" },
            { name: "defect-type", value: "product" },
          ])}
          index={0}
          expand={() => undefined}
        />
      </Tbody>
    </Table>,
  );
  expect(getByText("TEST-1")).toBeInTheDocument();
  expect(
    container.querySelector(
      'a[href="https://redhat.atlassian.net/browse/TEST-1"]',
    ),
  ).not.toBeNull();
});

test.each([
  [[{ name: "ignored", value: "true" }], true],
  [[{ name: "ignored", value: "expected flaky test" }], true],
  [[{ name: "ignored", value: "" }], false],
  [[], false],
  [[{ name: "ticket", value: "TEST-1" }], false],
])("isIgnoredTest with %j returns %s", (properties, expected) => {
  const testcase = buildTestCase(properties);
  expect(isIgnoredTest(testcase)).toBe(expected);
});

test.each([
  [[{ name: "ticket", value: "TEST-1" }], 1],
  [
    [
      { name: "ticket", value: "TEST-1" },
      { name: "ignored", value: "true" },
    ],
    0,
  ],
])(
  "countTrackedTests excludes the ignored tests with %j, expecting %s",
  (properties, expected) => {
    const testcase = buildTestCase(properties);
    expect(countTrackedTests([testcase])).toBe(expected);
  },
);

test("an ignored test case displays a yellow Ignored label instead of Failure", () => {
  const { container } = render(
    <Table>
      <Tbody>
        <TestCase
          testcase={buildTestCase([
            { name: "ignored", value: "true" },
          ])}
          index={0}
          expand={() => undefined}
        />
      </Tbody>
    </Table>,
  );
  expect(container.querySelector(".pf-m-yellow")).toHaveTextContent("Ignored");
  expect(container.querySelector(".pf-m-red")).toBeNull();
});
