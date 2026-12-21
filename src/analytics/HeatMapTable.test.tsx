import HeatMapTable from "./HeatMapTable";
import { renderWithProviders } from "__tests__/renders";

const hardwareLabel = {
  id: "Xeon",
  display_name: "Xeon",
  query: "nodes.hardware.cpu_model='Xeon'",
};

const componentLabel = {
  id: "ocp-1",
  display_name: "OpenShift 4.18",
  query: "components.id='ocp-1'",
};

test("cells with jobs link to the job stats page with the selection", () => {
  const { getByRole } = renderWithProviders(
    <HeatMapTable
      labelsY={[hardwareLabel]}
      labelsX={[componentLabel]}
      matrix={[[3]]}
      maxValue={3}
    />,
    {
      initialEntries: [
        "/analytics/hardware_coverage?range=last7Days&query=(remoteci.name='my-remoteci')",
      ],
    },
  );
  const cell = getByRole("link", { name: "3" });
  const params = new URLSearchParams(cell.getAttribute("href")!.split("?")[1]);
  expect(params.get("query")).toBe(
    "(((remoteci.name='my-remoteci')) and (nodes.hardware.cpu_model='Xeon') and (components.id='ocp-1'))",
  );
  expect(params.get("range")).toBe("last7Days");
  expect(cell).toHaveAttribute("title", "(Xeon, OpenShift 4.18): 3");
});

test("empty cells are not links", () => {
  const { container } = renderWithProviders(
    <HeatMapTable
      labelsY={[hardwareLabel]}
      labelsX={[componentLabel]}
      matrix={[[0]]}
      maxValue={3}
    />,
  );
  expect(container.querySelector('a[href*="job_stats"]')).toBeNull();
});

test("labelsY link to the component page when linkLabelsY is set", () => {
  const { getByRole } = renderWithProviders(
    <HeatMapTable
      labelsY={[
        {
          id: "rpm-1",
          display_name: "python3-kubernetes",
          query: "components.id='rpm-1'",
        },
      ]}
      labelsX={[componentLabel]}
      matrix={[[1]]}
      maxValue={1}
      linkLabelsY
    />,
  );
  expect(
    getByRole("link", { name: "python3-kubernetes" }).getAttribute("href"),
  ).toBe("/components/rpm-1");
});
