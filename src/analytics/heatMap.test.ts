import { createJobStatsLink, viridisFixedColor } from "./heatMap";

test("viridisFixedColor returns transparent for zero", () => {
  expect(viridisFixedColor(0, 10)).toBe("transparent");
});

test("viridisFixedColor returns the lowest color for the smallest value", () => {
  expect(viridisFixedColor(1, 100)).toBe("rgb(68, 1, 84)");
});

test("viridisFixedColor returns the highest color for the max value", () => {
  expect(viridisFixedColor(10, 10)).toBe("rgb(208, 225, 28)");
});

test("viridisFixedColor clamps out of range values", () => {
  expect(viridisFixedColor(20, 10)).toBe("rgb(208, 225, 28)");
  expect(viridisFixedColor(-1, 10)).toBe("rgb(68, 1, 84)");
});

test("createJobStatsLink combines the labels queries and keeps the time range", () => {
  const link = createJobStatsLink(
    {
      id: "Xeon",
      display_name: "Xeon",
      query: "nodes.hardware.cpu_model='Xeon'",
    },
    {
      id: "ocp-1",
      display_name: "OpenShift 4.18",
      query: "components.id='ocp-1'",
    },
    new URLSearchParams("range=last30Days&after=2026-11-20&before=2026-12-20"),
  );
  expect(link).toBe(
    "/analytics/job_stats?query=%28%28nodes.hardware.cpu_model%3D%27Xeon%27%29+and+%28components.id%3D%27ocp-1%27%29%29&range=last30Days&after=2026-11-20&before=2026-12-20",
  );
});

test("createJobStatsLink includes the global job selection", () => {
  const link = createJobStatsLink(
    {
      id: "Xeon",
      display_name: "Xeon",
      query: "nodes.hardware.cpu_model='Xeon'",
    },
    {
      id: "ocp-1",
      display_name: "OpenShift 4.18",
      query: "components.id='ocp-1'",
    },
    new URLSearchParams(
      "query=((tag in [daily]) and (team.name=DCI))&range=last7Days",
    ),
  );
  expect(link).not.toBe(null);
  const params = new URLSearchParams(link!.split("?")[1]);
  expect(params.get("query")).toBe(
    "((((tag in [daily]) and (team.name=DCI))) and (nodes.hardware.cpu_model='Xeon') and (components.id='ocp-1'))",
  );
  expect(params.get("range")).toBe("last7Days");
});

test("createJobStatsLink returns null when a label has no query", () => {
  const searchParams = new URLSearchParams();
  const component = {
    id: "ocp-1",
    display_name: "OpenShift 4.18",
    query: "components.id='ocp-1'",
  };
  expect(
    createJobStatsLink(
      { id: "Xeon", display_name: "Xeon" },
      component,
      searchParams,
    ),
  ).toBe(null);
  expect(
    createJobStatsLink(
      component,
      { id: "Xeon", display_name: "Xeon" },
      searchParams,
    ),
  ).toBe(null);
});
