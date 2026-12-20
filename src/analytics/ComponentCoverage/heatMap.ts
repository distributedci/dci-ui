import type { IAnalyticsJob } from "types";
import type { HeatMapLabel, HeatMapMatrix } from "analytics/heatMap";

export function createHeatMap(
  jobs: IAnalyticsJob[],
  sourceType: string,
  targetType: string,
): HeatMapMatrix {
  const sourceMap = new Map<string, HeatMapLabel>();
  const targetMap = new Map<string, HeatMapLabel>();

  for (const job of jobs) {
    for (const component of job.components ?? []) {
      if (component.type === sourceType && !sourceMap.has(component.id)) {
        sourceMap.set(component.id, {
          id: component.id,
          display_name: component.display_name,
          query: `components.id='${component.id}'`,
        });
      }
      if (component.type === targetType && !targetMap.has(component.id)) {
        targetMap.set(component.id, {
          id: component.id,
          display_name: component.display_name,
          query: `components.id='${component.id}'`,
        });
      }
    }
  }

  const labelsY = Array.from(sourceMap.values());
  const labelsX = Array.from(targetMap.values());

  const indexMapY = new Map<string, number>();
  const indexMapX = new Map<string, number>();
  labelsY.forEach((comp, i) => indexMapY.set(comp.id, i));
  labelsX.forEach((comp, i) => indexMapX.set(comp.id, i));

  const matrix = Array.from({ length: labelsY.length }, () =>
    Array(labelsX.length).fill(0),
  );

  let maxValue = 0;

  for (const job of jobs) {
    const sourceIds =
      job.components?.filter((c) => c.type === sourceType).map((c) => c.id) ??
      [];
    const targetIds =
      job.components?.filter((c) => c.type === targetType).map((c) => c.id) ??
      [];

    for (const sourceId of sourceIds) {
      const row = indexMapY.get(sourceId);
      if (row === undefined) continue;

      for (const targetId of targetIds) {
        const col = indexMapX.get(targetId);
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
