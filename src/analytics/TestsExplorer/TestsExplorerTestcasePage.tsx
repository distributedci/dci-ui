import {
  Card,
  CardBody,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Form,
  FormGroup,
  Gallery,
  Label,
  PageSection,
  Skeleton,
} from "@patternfly/react-core";
import { Breadcrumb } from "ui";
import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { useLazyGetAnalyticsTestsJobsQuery } from "analytics/analyticsApi";
import AnalyticsToolbar from "analytics/toolbar/AnalyticsToolbar";
import {
  analyseTests,
  buildTestcaseJobsQuery,
  parseTestcaseId,
} from "analytics/tests/testsAnalysis";
import {
  JobsFlaskyGraph,
  Legend,
  StatusChip,
  StatusCount,
} from "analytics/tests/JobsFlaskyGraph";
import {
  formatSuccessRate,
  withTestcaseStats,
  type TestcaseStatsEntry,
} from "analytics/tests/testsExplorer";
import { TestcaseTickets } from "analytics/tests/TestcaseTickets";
import { groupByKeys, groupByKeysWithLabel } from "types";
import type { AnalyticsToolbarSearch, IAnalyticsJob, IGroupByKey } from "types";
import Select from "ui/form/Select";
import { sort } from "services/sort";
import StatChart from "analytics/StatChart";
import { getTestcaseStatsByGroup } from "./testcaseCharts";

function TestcaseCharts({
  testcase,
  jobs,
}: {
  testcase: TestcaseStatsEntry;
  jobs: IAnalyticsJob[];
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [groupByKey, setGroupByKey] = useState<IGroupByKey>(
    (searchParams.get("groupByKey") as IGroupByKey) || "topic",
  );

  useEffect(() => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set("groupByKey", groupByKey);
    setSearchParams(newParams, { replace: true });
  }, [groupByKey]);

  const testcaseStats = useMemo(
    () => getTestcaseStatsByGroup(testcase, jobs, groupByKey),
    [testcase, jobs, groupByKey],
  );

  return (
    <Card className="pf-v6-u-mt-md">
      <CardBody>
        <Form onSubmit={(e) => e.preventDefault()}>
          <FormGroup label="Group by">
            <Select
              onSelect={(selection) => {
                if (selection) {
                  setGroupByKey(selection.value as IGroupByKey);
                }
              }}
              item={{
                value: groupByKey,
                label: groupByKeysWithLabel[groupByKey],
              }}
              items={groupByKeys.map((key) => ({
                value: key,
                label: groupByKeysWithLabel[key],
              }))}
            />
          </FormGroup>
        </Form>
        <Gallery hasGutter className="pf-v6-u-py-md">
          {Object.entries(testcaseStats)
            .sort(([name1], [name2]) => sort(name1, name2))
            .map(([name, stat]) => (
              <Card key={name}>
                <CardBody>
                  <StatChart name={name} stat={stat} itemLabel="job" />
                </CardBody>
              </Card>
            ))}
        </Gallery>
      </CardBody>
    </Card>
  );
}

export function TestcaseDetails({
  testcase,
  jobs,
}: {
  testcase: TestcaseStatsEntry;
  jobs: IAnalyticsJob[];
}) {
  return (
    <>
      <Card className="pf-v6-u-mt-md">
        <CardBody>
          <DescriptionList
            isHorizontal
            columnModifier={{
              default: "1Col",
              lg: "3Col",
            }}
          >
            <DescriptionListGroup>
              <DescriptionListTerm>Test case</DescriptionListTerm>
              <DescriptionListDescription>
                {testcase.name}
              </DescriptionListDescription>
              <DescriptionListTerm>Class name</DescriptionListTerm>
              <DescriptionListDescription>
                {testcase.classname}
              </DescriptionListDescription>
              <DescriptionListTerm>Test suite</DescriptionListTerm>
              <DescriptionListDescription>
                {testcase.testsuiteName}
              </DescriptionListDescription>
              <DescriptionListTerm>File name</DescriptionListTerm>
              <DescriptionListDescription>
                {testcase.filename}
              </DescriptionListDescription>
              <DescriptionListTerm>Success</DescriptionListTerm>
              <DescriptionListDescription>
                <StatusCount status="success" total={testcase.stats.success} />
              </DescriptionListDescription>
              <DescriptionListTerm>Failure</DescriptionListTerm>
              <DescriptionListDescription>
                <StatusCount status="failure" total={testcase.stats.failure} />
              </DescriptionListDescription>
              <DescriptionListTerm>Error</DescriptionListTerm>
              <DescriptionListDescription>
                <StatusCount status="error" total={testcase.stats.error} />
              </DescriptionListDescription>
              <DescriptionListTerm>Skipped</DescriptionListTerm>
              <DescriptionListDescription>
                <StatusCount status="skipped" total={testcase.stats.skipped} />
              </DescriptionListDescription>
              <DescriptionListTerm>Success rate</DescriptionListTerm>
              <DescriptionListDescription>
                {formatSuccessRate(testcase.stats.successRate)}
              </DescriptionListDescription>
              {testcase.stats.ignored > 0 && (
                <>
                  <DescriptionListTerm>Ignored</DescriptionListTerm>
                  <DescriptionListDescription>
                    <StatusCount
                      status="ignored"
                      total={testcase.stats.ignored}
                    />
                  </DescriptionListDescription>
                </>
              )}
              <DescriptionListTerm>Last status</DescriptionListTerm>
              <DescriptionListDescription>
                <StatusChip
                  status={
                    testcase.ignored ? "ignored" : testcase.stats.lastStatus
                  }
                />
              </DescriptionListDescription>
              {(testcase.stats.failure > 0 || testcase.stats.error > 0) &&
                (testcase.tickets.length > 0 ||
                  testcase.defectTypes.length > 0) && (
                  <>
                    <DescriptionListTerm>Ticket</DescriptionListTerm>
                    <DescriptionListDescription>
                      <TestcaseTickets
                        tickets={testcase.tickets}
                        defectTypes={testcase.defectTypes}
                      />
                    </DescriptionListDescription>
                  </>
                )}
            </DescriptionListGroup>
          </DescriptionList>
        </CardBody>
      </Card>
      <Card className="pf-v6-u-mt-md">
        <CardBody>
          <Legend />
          <JobsFlaskyGraph
            testcase={testcase.name}
            jobs={testcase.jobs}
            ignored={testcase.ignored}
          />
        </CardBody>
      </Card>
      <TestcaseCharts testcase={testcase} jobs={jobs} />
    </>
  );
}

export default function TestsExplorerTestcasePage() {
  const { testcase_id: testcaseId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const [getAnalyticsTestsJobsQuery, { data, isLoading, isFetching }] =
    useLazyGetAnalyticsTestsJobsQuery();

  const testsExplorerSearch = searchParams.toString();
  const testsExplorerLink =
    testsExplorerSearch === ""
      ? "/analytics/tests_explorer"
      : `/analytics/tests_explorer?${testsExplorerSearch}`;

  const getTests = (values: AnalyticsToolbarSearch) => {
    // restrict the jobs to the ones executing this test case
    const identity = parseTestcaseId(testcaseId);
    const testcaseQuery =
      identity === null
        ? values.query
        : (buildTestcaseJobsQuery(values.query, identity) ?? values.query);
    if (testcaseQuery !== "") {
      getAnalyticsTestsJobsQuery({ ...values, query: testcaseQuery });
    }
  };

  const testcase = useMemo(
    () =>
      data === undefined
        ? undefined
        : withTestcaseStats(analyseTests(data.jobs)).find(
            (test) => test.id === testcaseId,
          ),
    [data, testcaseId],
  );

  return (
    <PageSection>
      <Breadcrumb
        links={[
          { to: "/", title: "DCI" },
          { to: "/analytics", title: "Analytics" },
          { to: testsExplorerLink, title: "Tests Explorer" },
          { title: testcase?.name ?? "Test case" },
        ]}
      />
      <Content component="h1">{testcase?.name ?? "Test case"}</Content>
      <AnalyticsToolbar
        onLoad={getTests}
        onSearch={getTests}
        isLoading={isFetching}
        data={data}
      />
      {isLoading ? (
        <Skeleton
          screenreaderText="Loading analytics jobs"
          className="pf-v6-u-mt-md"
          style={{ height: 80 }}
        />
      ) : (
        testcase !== undefined && (
          <TestcaseDetails testcase={testcase} jobs={data?.jobs ?? []} />
        )
      )}
      {!isLoading && data !== undefined && testcase === undefined && (
        <Label isCompact color="blue" className="pf-v6-u-mt-md">
          {`There is no testcase matching ${testcaseId} in the results of the
          query.`}
        </Label>
      )}
    </PageSection>
  );
}
