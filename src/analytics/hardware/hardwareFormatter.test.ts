import { test, expect } from "vitest";
import { formatHardwareData } from "./hardwareFormatter";
import nodes from "./__tests__/fixtures/nodes.json";
import expectedFormattedNodes from "./__tests__/fixtures/expectedFormattedNodes.json";

test("formatHardwareData", () => {
  expect(formatHardwareData(nodes)).toEqual(expectedFormattedNodes);
});

test("formatHardwareData with a node without hardware data", () => {
  const formattedNodes = formatHardwareData([{ node: "controller-1" }]);
  expect(formattedNodes).toHaveLength(1);
  expect(formattedNodes[0].name).toBe("controller-1");
  expect(formattedNodes[0].hardware).toBeNull();
  expect(formattedNodes[0].kernel).toBeNull();
});
