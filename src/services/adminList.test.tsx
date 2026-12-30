import { screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router";
import { renderWithProviders } from "__tests__/renders";
import {
  createListSearch,
  parseAdminListParams,
  useAdminListParams,
} from "./adminList";

test.each([
  ["", 20, 0],
  ["?limit=999&offset=431", 200, 400],
  ["?limit=10&offset=19", 10, 10],
  ["?limit=1.5&offset=21", 20, 20],
  ["?limit=0&offset=-1", 20, 0],
  ["?limit=bad&offset=bad", 20, 0],
  ["?limit=10&offset=1.5", 10, 0],
  ["?limit=10&offset=9007199254740992", 10, 0],
  ["?limit=Infinity&offset=Infinity", 20, 0],
  ["?limit=-20&offset=0", 20, 0],
])("normalizes pagination %s", (search, limit, offset) => {
  expect(parseAdminListParams(search, ["name"])).toMatchObject({
    limit,
    offset,
  });
});

test("projects only allowed filters and ignores archived state or arbitrary URL fields", () => {
  const parsed = parseAdminListParams(
    "?tab=organizations&where=organization_name:Owner,name:Repo,state:archived&secret=private",
    ["name"],
  );
  expect(parsed.filters).toEqual({ name: "Repo" });
  const params = new URLSearchParams(createListSearch(parsed));
  expect(Object.fromEntries(params)).toEqual({
    limit: "20",
    offset: "0",
    sort: "-created_at,-id",
    where: "name:Repo",
  });
});

test("encodes combined filters without changing case, Unicode or reserved URL characters", () => {
  const filters = { organization_name: "DCI & Co", name: "é+#repo" };
  const search = createListSearch({ limit: 20, offset: 0, filters });
  expect(new URLSearchParams(search).get("where")).toBe(
    "name:é+#repo,organization_name:DCI & Co",
  );
  expect(
    parseAdminListParams(search, ["organization_name", "name"]).filters,
  ).toEqual(filters);
  expect(
    new URLSearchParams(
      createListSearch({ limit: 20, offset: 0, filters: {} }),
    ).has("where"),
  ).toBe(false);
});

function ListControls() {
  const list = useAdminListParams(["name"]);
  const location = useLocation();
  return (
    <>
      <output>{location.search}</output>
      <p>{JSON.stringify(list.params)}</p>
      <button onClick={() => list.setFilters({ name: "Other" })}>Filter</button>
      <button onClick={() => list.setPage(3)}>Page</button>
      <button onClick={() => list.setPerPage(10)}>Size</button>
      <button onClick={() => list.setFilters({})}>Clear</button>
    </>
  );
}

test("URL updates preserve the tab, reset pagination, and migrate direct filter links", async () => {
  const { user } = renderWithProviders(<ListControls />, {
    initialEntries: ["/?tab=organizations&limit=20&offset=40&name=Old"],
  });
  await user.click(screen.getByText("Filter"));
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("where=name%3AOther"),
  );
  expect(screen.getByRole("status")).toHaveTextContent("tab=organizations");
  expect(screen.getByRole("status")).toHaveTextContent("offset=0");
  await user.click(screen.getByText("Page"));
  expect(screen.getByRole("status")).toHaveTextContent("offset=40");
  await user.click(screen.getByText("Size"));
  expect(screen.getByRole("status")).toHaveTextContent("limit=10&offset=0");
  await user.click(screen.getByText("Clear"));
  expect(screen.getByRole("status")).not.toHaveTextContent("where=");
  expect(screen.getByRole("status")).not.toHaveTextContent("name=Old");
});
