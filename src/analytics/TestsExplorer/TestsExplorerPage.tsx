import {
  Card,
  CardBody,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  Gallery,
  Label,
  PageSection,
  Pagination,
  Skeleton,
  TextInput,
} from "@patternfly/react-core";
import { Breadcrumb } from "ui";
import { createRef, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  type OnSort,
} from "@patternfly/react-table";
import { useLazyGetAnalyticsTestsAggregationsQuery } from "analytics/analyticsApi";
import AnalyticsToolbar from "analytics/toolbar/AnalyticsToolbar";
import ScreeshotNodeButton from "ui/ScreenshotNodeButton";
import { useDebounce } from "use-debounce";
import { offsetAndLimitToPage, pageAndLimitToOffset } from "services/filters";
import {
  computeGlobalStats,
  computeTrackedFailures,
  filterTestcases,
  formatSuccessRate,
  groupTestsStats,
  runsToStat,
  sortTestcases,
  type TestcaseGroupKey,
  type TestcaseSortKey,
  type TestcaseAggregateEntry,
} from "analytics/tests/testsExplorer";
import StatChart from "analytics/StatChart";
import { TestcaseTickets } from "analytics/tests/TestcaseTickets";
import { StatusCount } from "analytics/tests/JobsFlaskyGraph";
import Select from "ui/form/Select";
import { sort } from "services/sort";
import type { AnalyticsToolbarSearch } from "types";

const testcaseGroupKeys: { value: "all" | TestcaseGroupKey; label: string }[] =
  [
    { value: "all", label: "All test cases" },
    { value: "testsuiteName", label: "Test suite" },
    { value: "filename", label: "File name" },
    { value: "classname", label: "Class name" },
  ];

const columns: { key: TestcaseSortKey; title: string }[] = [
  { key: "name", title: "Test case" },
  { key: "testsuiteName", title: "Test suite" },
  { key: "filename", title: "File name" },
  { key: "classname", title: "Class name" },
  { key: "success", title: "Success" },
  { key: "failure", title: "Failure" },
  { key: "error", title: "Error" },
  { key: "skipped", title: "Skipped" },
  { key: "ignored", title: "Ignored" },
  { key: "successRate", title: "Success rate" },
  { key: "tickets", title: "Ticket" },
];

const failureSortIndex = columns.findIndex(
  (column) => column.key === "failure",
);

function TestcaseLink({ testcase }: { testcase: TestcaseAggregateEntry }) {
  const [searchParams] = useSearchParams();
  return (
    <Link
      to={{
        pathname: `/analytics/tests_explorer/${encodeURIComponent(testcase.id)}`,
        search: searchParams.toString(),
      }}
    >
      {testcase.name}
    </Link>
  );
}

function GlobalStats({ tests }: { tests: TestcaseAggregateEntry[] }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [groupKey, setGroupKey] = useState<"all" | TestcaseGroupKey>(
    (searchParams.get("testsGroupBy") as "all" | TestcaseGroupKey) || "all",
  );
  const stats = useMemo(() => computeGlobalStats(tests), [tests]);
  const trackedFailures = useMemo(() => computeTrackedFailures(tests), [tests]);

  useEffect(() => {
    const newParams = new URLSearchParams(searchParams);
    if (groupKey === "all") {
      newParams.delete("testsGroupBy");
    } else {
      newParams.set("testsGroupBy", groupKey);
    }
    setSearchParams(newParams, { replace: true });
  }, [groupKey]);

  const groupedStats = useMemo(() => {
    if (groupKey === "all") {
      return { "Displayed test cases": runsToStat(stats) };
    }
    return groupTestsStats(tests, groupKey);
  }, [tests, groupKey, stats]);

  return (
    <Card className="pf-v6-u-mt-md">
      <CardBody>
        <Flex
          direction={{ default: "column", lg: "row" }}
          justifyContent={{ default: "justifyContentSpaceBetween" }}
        >
          <FlexItem flex={{ default: "flex_2" }}>
            <DescriptionList
              isHorizontal
              columnModifier={{
                default: "2Col",
                lg: "3Col",
              }}
            >
              <DescriptionListGroup>
                <DescriptionListTerm>Test cases</DescriptionListTerm>
                <DescriptionListDescription>
                  {stats.testcases}
                </DescriptionListDescription>
                <DescriptionListTerm>Runs</DescriptionListTerm>
                <DescriptionListDescription>
                  {stats.runs}
                </DescriptionListDescription>
                <DescriptionListTerm>Success</DescriptionListTerm>
                <DescriptionListDescription>
                  <StatusCount status="success" total={stats.success} />
                </DescriptionListDescription>
                <DescriptionListTerm>Failure</DescriptionListTerm>
                <DescriptionListDescription>
                  <StatusCount status="failure" total={stats.failure} />
                </DescriptionListDescription>
                <DescriptionListTerm>Error</DescriptionListTerm>
                <DescriptionListDescription>
                  <StatusCount status="error" total={stats.error} />
                </DescriptionListDescription>
                <DescriptionListTerm>Skipped</DescriptionListTerm>
                <DescriptionListDescription>
                  <StatusCount status="skipped" total={stats.skipped} />
                </DescriptionListDescription>
                <DescriptionListTerm>Ignored</DescriptionListTerm>
                <DescriptionListDescription>
                  <StatusCount status="ignored" total={stats.ignored} />
                </DescriptionListDescription>
                <DescriptionListTerm>Success rate</DescriptionListTerm>
                <DescriptionListDescription>
                  {formatSuccessRate(stats.successRate)}
                </DescriptionListDescription>
                <DescriptionListTerm>Tracked failures</DescriptionListTerm>
                <DescriptionListDescription>
                  {`${trackedFailures.tracked} / ${trackedFailures.failed} (${formatSuccessRate(trackedFailures.trackedRate)})`}
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </FlexItem>
          <FlexItem>
            <Form onSubmit={(e) => e.preventDefault()}>
              <FormGroup label="Group by">
                <Select
                  onSelect={(selection) => {
                    if (selection) {
                      setGroupKey(selection.value as "all" | TestcaseGroupKey);
                    }
                  }}
                  item={{
                    value: groupKey,
                    label:
                      testcaseGroupKeys.find((key) => key.value === groupKey)
                        ?.label ?? "",
                  }}
                  items={testcaseGroupKeys}
                />
              </FormGroup>
            </Form>
          </FlexItem>
        </Flex>
        <Gallery hasGutter className="pf-v6-u-pt-md">
          {Object.entries(groupedStats)
            .sort(([name1], [name2]) => sort(name1, name2))
            .map(([name, stat]) => (
              <Card key={name}>
                <CardBody>
                  <StatChart name={name} stat={stat} itemLabel="run" />
                </CardBody>
              </Card>
            ))}
        </Gallery>
      </CardBody>
    </Card>
  );
}

export function TestsExplorerTable({
  tests,
}: {
  tests: TestcaseAggregateEntry[];
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pagination, setPagination] = useState<{
    offset: number;
    limit: number;
  }>({
    offset: 0,
    limit: 100,
  });
  const [sortBy, setSortBy] = useState<{
    index: number;
    direction: "asc" | "desc";
  }>({
    index: failureSortIndex,
    direction: "desc",
  });
  const graphRef = createRef<HTMLDivElement>();
  const [filter, setFilter] = useState(searchParams.get("filter") || "");
  const [debouncedFilter] = useDebounce(filter, 1000);

  const updateFilter = (newFilter: string) => {
    setFilter(newFilter);
    const newParams = new URLSearchParams(searchParams);
    if (newFilter) {
      newParams.set("filter", newFilter);
    } else {
      newParams.delete("filter");
    }
    setSearchParams(newParams, { replace: true });
  };

  const handleSort: OnSort = (_, columnIndex, sortByDirection) => {
    setSortBy({
      index: columnIndex,
      direction: String(sortByDirection) as "asc" | "desc",
    });
  };

  const sortedTests = useMemo(() => {
    const filteredTests = filterTestcases(tests, debouncedFilter);
    const column = columns[sortBy.index];
    if (column === undefined) {
      return filteredTests;
    }
    return sortTestcases(filteredTests, column.key, sortBy.direction);
  }, [tests, debouncedFilter, sortBy]);

  const pagedTests = sortedTests.slice(
    pagination.offset,
    pagination.offset + pagination.limit,
  );

  return (
    <div>
      <Card className="pf-v6-u-mt-md">
        <CardBody>
          <Form onSubmit={(e) => e.preventDefault()}>
            <div className="flex items-center justify-between">
              <div>
                <FormGroup label="Filter testcases">
                  <TextInput
                    id="tests-explorer-filter"
                    type="text"
                    value={filter}
                    onChange={(event, value) => {
                      event.preventDefault();
                      return updateFilter(value);
                    }}
                    placeholder="Filter by file name, class name or testcase"
                    style={{ minWidth: "300px" }}
                  />
                </FormGroup>
              </div>
              <div>
                <ScreeshotNodeButton
                  node={graphRef}
                  filename="tests-explorer.png"
                />
              </div>
            </div>
          </Form>
        </CardBody>
      </Card>
      <div ref={graphRef} className="pf-v6-u-pb-md">
        <GlobalStats tests={sortedTests} />
        <Card className="pf-v6-u-mt-md">
          <CardBody style={{ overflowX: "auto" }}>
            <Pagination
              variant="top"
              widgetId="tests-explorer-pagination"
              perPage={pagination.limit}
              page={offsetAndLimitToPage(pagination.offset, pagination.limit)}
              itemCount={sortedTests.length}
              onSetPage={(_, newPage) => {
                setPagination({
                  ...pagination,
                  offset: pageAndLimitToOffset(newPage, pagination.limit),
                });
              }}
              onPerPageSelect={(_, newPerPage) => {
                setPagination({ ...pagination, limit: newPerPage });
              }}
            />
            <Table>
              <Thead>
                <Tr>
                  {columns.map((column, columnIndex) => (
                    <Th
                      key={column.key}
                      modifier="wrap"
                      sort={{
                        sortBy,
                        columnIndex,
                        onSort: handleSort,
                      }}
                    >
                      {column.title}
                    </Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {pagedTests.map((testcase) => (
                  <Tr key={testcase.id}>
                    <Td dataLabel="Test case">
                      <TestcaseLink testcase={testcase} />
                    </Td>
                    <Td dataLabel="Test suite">{testcase.testsuiteName}</Td>
                    <Td dataLabel="File name">{testcase.filename}</Td>
                    <Td dataLabel="Class name">{testcase.classname}</Td>
                    <Td dataLabel="Success">
                      <StatusCount
                        status="success"
                        total={testcase.stats.success}
                      />
                    </Td>
                    <Td dataLabel="Failure">
                      <StatusCount
                        status="failure"
                        total={testcase.stats.failure}
                      />
                    </Td>
                    <Td dataLabel="Error">
                      <StatusCount
                        status="error"
                        total={testcase.stats.error}
                      />
                    </Td>
                    <Td dataLabel="Skipped">
                      <StatusCount
                        status="skipped"
                        total={testcase.stats.skipped}
                      />
                    </Td>
                    <Td dataLabel="Ignored">
                      <StatusCount
                        status="ignored"
                        total={testcase.stats.ignored}
                      />
                    </Td>
                    <Td dataLabel="Success rate">
                      {formatSuccessRate(testcase.stats.successRate)}
                    </Td>
                    <Td dataLabel="Ticket">
                      {(testcase.stats.failure > 0 ||
                        testcase.stats.error > 0) && (
                        <TestcaseTickets
                          tickets={testcase.tickets}
                          defectTypes={testcase.defectTypes}
                        />
                      )}
                    </Td>
                  </Tr>
                ))}
                {debouncedFilter !== "" && sortedTests.length === 0 && (
                  <Tr>
                    <Td colSpan={columns.length}>
                      <Label isCompact color="blue">
                        There is no testcase matching your search.
                      </Label>
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
            <Pagination
              variant="bottom"
              widgetId="tests-explorer-pagination"
              perPage={pagination.limit}
              page={offsetAndLimitToPage(pagination.offset, pagination.limit)}
              itemCount={sortedTests.length}
              onSetPage={(_, newPage) => {
                setPagination({
                  ...pagination,
                  offset: pageAndLimitToOffset(newPage, pagination.limit),
                });
              }}
              onPerPageSelect={(_, newPerPage) => {
                setPagination({ ...pagination, limit: newPerPage });
              }}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function TestsExplorer({
  isLoading,
  data,
  ...props
}: {
  isLoading: boolean;
  data: { tests: TestcaseAggregateEntry[]; total: number } | undefined;
} & React.ComponentProps<"div">) {
  if (isLoading) {
    return (
      <div {...props}>
        <Card>
          <CardBody>
            <Skeleton
              screenreaderText="Loading analytics test cases"
              style={{ height: 80 }}
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  if (data === undefined) {
    return null;
  }

  return (
    <div {...props}>
      <TestsExplorerTable tests={data.tests} />
    </div>
  );
}

export default function TestsExplorerPage() {
  const [getAnalyticsTestsAggregationsQuery, { data, isLoading, isFetching }] =
    useLazyGetAnalyticsTestsAggregationsQuery();
  const getTests = (values: AnalyticsToolbarSearch) => {
    if (values.query) {
      getAnalyticsTestsAggregationsQuery(values);
    }
  };
  return (
    <PageSection>
      <Breadcrumb
        links={[
          { to: "/", title: "DCI" },
          { to: "/analytics", title: "Analytics" },
          { title: "Tests Explorer" },
        ]}
      />
      <Content component="h1">Tests Explorer</Content>
      <Content component="p">Explore test results across jobs.</Content>
      <AnalyticsToolbar
        onLoad={getTests}
        onSearch={getTests}
        isLoading={isFetching}
        data={undefined}
      />
      <TestsExplorer
        isLoading={isLoading}
        data={data}
        className="pf-v6-u-mt-md"
      />
    </PageSection>
  );
}
