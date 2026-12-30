import { eventPatternSchema, remoteciIdSchema } from "./validation";

test.each(["", "\ud800", "a".repeat(256), "é".repeat(128), "😀".repeat(64)])(
  "rejects invalid or oversized UTF-8 patterns",
  (event) => {
    expect(eventPatternSchema.isValidSync(event)).toBe(false);
  },
);
test.each([
  "#",
  " github.distributedci.# ",
  "a".repeat(255),
  "é".repeat(127) + "a",
  "😀".repeat(63) + "abc",
])("keeps valid patterns unchanged, including 255-byte boundaries", (event) => {
  expect(eventPatternSchema.validateSync(event)).toBe(event);
});
test.each(["", "not-a-uuid", "d6a899ef-e466-488e-a205"])(
  "rejects an invalid remoteci UUID",
  (value) => {
    expect(remoteciIdSchema.isValidSync(value)).toBe(false);
  },
);
test("accepts a remoteci UUID", () => {
  expect(
    remoteciIdSchema.isValidSync("d6a899ef-e466-488e-a205-9e31f51c1351"),
  ).toBe(true);
});
