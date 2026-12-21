import type { IAnalyticsHardwareJob } from "types";
import {
  formatHardwareData,
  type INode,
} from "analytics/hardware/hardwareFormatter";
import type { HeatMapLabel, HeatMapMatrix } from "analytics/heatMap";
import { humanizeBytes } from "services/bytes";

export const HARDWARE_TYPES = [
  "product",
  "vendor",
  "motherboard",
  "bios",
  "cpu",
  "disk.vendor",
  "disk.product",
  "disk.device",
  "networkCard.vendor",
  "networkCard.product",
  "networkCard.interfaceName",
  "memory",
  "nbCore",
  "nbThread",
] as const;

export type HardwareType = (typeof HARDWARE_TYPES)[number];

type HardwareValue = {
  display_name: string;
  query: string;
};

function cleanHardwareValues(
  field: string,
  values: (string | null | undefined)[],
): HardwareValue[] {
  return values
    .filter((v): v is string => !!v && v !== "N/A")
    .map((v) => ({
      display_name: v,
      query: `nodes.hardware.${field}='${v}'`,
    }));
}

function getHardwareValues(
  node: INode,
  hardwareType: HardwareType,
): HardwareValue[] {
  if (!node.hardware) return [];

  const h = node.hardware;

  switch (hardwareType) {
    case "product":
      return cleanHardwareValues("system_model", [h.system_model]);
    case "vendor":
      return cleanHardwareValues("system_vendor", [h.system_vendor]);
    case "motherboard":
      return cleanHardwareValues("system_family", [h.system_family]);
    case "bios":
      return cleanHardwareValues("bios_version", [h.bios_version]);
    case "cpu":
      return cleanHardwareValues("cpu_model", [h.cpu_model]);
    case "disk.vendor":
      return cleanHardwareValues(
        "storage_devices.vendor",
        (h.storage_devices ?? []).map((d) => d.vendor),
      );
    case "disk.product":
      return cleanHardwareValues(
        "storage_devices.model",
        (h.storage_devices ?? []).map((d) => d.model),
      );
    case "disk.device":
      return (h.storage_devices ?? []).flatMap((d) =>
        d.description
          ? cleanHardwareValues("storage_devices.description", [d.description])
          : cleanHardwareValues("storage_devices.businfo", [d.businfo]),
      );
    case "networkCard.vendor":
      return cleanHardwareValues(
        "network_interfaces.vendor",
        (h.network_interfaces ?? []).map((ni) => ni.vendor),
      );
    case "networkCard.product":
      return cleanHardwareValues(
        "network_interfaces.model",
        (h.network_interfaces ?? []).map((ni) => ni.model),
      );
    case "networkCard.interfaceName":
      return cleanHardwareValues(
        "network_interfaces.logical_name",
        (h.network_interfaces ?? []).map((ni) => ni.logical_name),
      );
    case "memory":
      return h.memory_total_gb > 0
        ? [
            {
              display_name: humanizeBytes(
                h.memory_total_gb * 1024 * 1024 * 1024,
              ),
              query: `nodes.hardware.memory_total_gb=${h.memory_total_gb}`,
            },
          ]
        : [];
    case "nbCore":
      return h.cpu_total_cores > 0
        ? [
            {
              display_name: `${h.cpu_total_cores} cores`,
              query: `nodes.hardware.cpu_total_cores=${h.cpu_total_cores}`,
            },
          ]
        : [];
    case "nbThread":
      return h.cpu_total_threads > 0
        ? [
            {
              display_name: `${h.cpu_total_threads} threads`,
              query: `nodes.hardware.cpu_total_threads=${h.cpu_total_threads}`,
            },
          ]
        : [];
    default:
      return [];
  }
}

function extractHardwareFromJob(job: IAnalyticsHardwareJob): INode[] {
  if (!job.nodes) return [];
  return formatHardwareData(job.nodes);
}

export function createHardwareCoverageHeatMap(
  jobs: IAnalyticsHardwareJob[],
  hardwareType: HardwareType,
  targetComponentType: string,
): HeatMapMatrix {
  const hardwareMap = new Map<string, HeatMapLabel>();
  const componentMap = new Map<string, HeatMapLabel>();

  // Jobs without hardware nodes cannot contribute to the coverage matrix
  for (const job of jobs) {
    const nodes = extractHardwareFromJob(job);
    if (nodes.length === 0) continue;

    for (const node of nodes) {
      const hardwareValues = getHardwareValues(node, hardwareType);
      for (const hardwareValue of hardwareValues) {
        if (!hardwareMap.has(hardwareValue.display_name)) {
          hardwareMap.set(hardwareValue.display_name, {
            id: hardwareValue.display_name,
            display_name: hardwareValue.display_name,
            query: hardwareValue.query,
          });
        }
      }
    }

    for (const component of job.components ?? []) {
      if (component.type === targetComponentType) {
        if (!componentMap.has(component.id)) {
          componentMap.set(component.id, {
            id: component.id,
            display_name: component.display_name,
            query: `components.id='${component.id}'`,
          });
        }
      }
    }
  }

  const labelsY = Array.from(hardwareMap.values()).sort((a, b) =>
    a.display_name.localeCompare(b.display_name),
  );
  const labelsX = Array.from(componentMap.values()).sort((a, b) =>
    a.display_name.localeCompare(b.display_name),
  );

  const indexMapY = new Map<string, number>();
  const indexMapX = new Map<string, number>();
  labelsY.forEach((item, i) => indexMapY.set(item.id, i));
  labelsX.forEach((comp, i) => indexMapX.set(comp.id, i));

  const matrix = Array.from({ length: labelsY.length }, () =>
    Array(labelsX.length).fill(0),
  );

  let maxValue = 0;

  // Count co-occurrences
  for (const job of jobs) {
    const nodes = extractHardwareFromJob(job);
    const targetComponentIds =
      job.components
        ?.filter((c) => c.type === targetComponentType)
        .map((c) => c.id) ?? [];

    const hardwareValues = new Set<string>();
    for (const node of nodes) {
      const nodeHardwareValues = getHardwareValues(node, hardwareType);
      for (const hardwareValue of nodeHardwareValues) {
        hardwareValues.add(hardwareValue.display_name);
      }
    }

    for (const hardwareValue of hardwareValues) {
      const row = indexMapY.get(hardwareValue);
      if (row === undefined) continue;

      for (const componentId of targetComponentIds) {
        const col = indexMapX.get(componentId);
        if (col === undefined) continue;

        matrix[row][col] += 1;
        if (matrix[row][col] > maxValue) {
          maxValue = matrix[row][col];
        }
      }
    }
  }

  return {
    labelsY,
    labelsX,
    matrix,
    maxValue,
  };
}
