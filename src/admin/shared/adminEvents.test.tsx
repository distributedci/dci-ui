import { screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, vi } from "vitest";
import { useLocation } from "react-router";
import { renderWithProviders } from "__tests__/renders";
import { server } from "__tests__/node";
import { remotecis } from "__tests__/data";
import AdminWebhooksPage from "admin/webhooks/AdminWebhooksPage";
import AdminEventPermissionsPage from "admin/eventPermissions/AdminEventPermissionsPage";
import type {
  GithubOrganization,
  GithubRegistry,
  GithubRepository,
  GithubWebhook,
} from "admin/webhooks/types";
import type { EventPermission } from "admin/eventPermissions/types";

const root = "https://api.distributed-ci.io/api/v1";
const repositoryId = "ae5b3835-032f-4378-aed7-19d5b00f0287";
const permissionId = "fe5b3835-032f-4378-aed7-19d5b00f0287";
const remoteciId = "d6a899ef-e466-488e-a205-9e31f51c1351";
const repository: GithubRepository = {
  id: repositoryId,
  name: "dci-ui",
  organization_name: "distributedci",
  etag: "repo-v1",
  state: "inactive",
  created_at: "2026-12-01T12:00:00",
  updated_at: "2026-12-01T12:00:00",
};
const permission: EventPermission = {
  id: permissionId,
  remoteci_id: remoteciId,
  event: "github.distributedci.dci-ui.#",
  state: "active",
  created_at: "2026-12-01T12:00:00",
  updated_at: "2026-12-01T12:00:00",
};
interface CapturedRequest {
  method: string;
  ifMatch: string | null;
  body?: Record<string, unknown>;
}
let repositories: GithubRepository[];
let organizations: GithubOrganization[];
let permissions: EventPermission[];
let version: number;
let mutations: CapturedRequest[];
let listRequests: URL[];

function Location() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function renderPage(page: "webhooks" | "event-permissions", search = "") {
  return renderWithProviders(
    <>
      {page === "webhooks" ? (
        <AdminWebhooksPage />
      ) : (
        <AdminEventPermissionsPage />
      )}
      <Location />
    </>,
    { initialEntries: [`/admin/${page}${search}`] },
  );
}

async function capture(request: Request) {
  const value: CapturedRequest = {
    method: request.method,
    ifMatch: request.headers.get("If-Match"),
  };
  if (request.method !== "DELETE")
    value.body = (await request.json()) as Record<string, unknown>;
  mutations.push(value);
  return value.body ?? {};
}

function webhookHandlers(registry: GithubRegistry) {
  const path = `${root}/github/webhooks/${registry}`;
  const envelope =
    registry === "repositories" ? "github_repository" : "github_organization";
  const items = (): GithubWebhook[] =>
    registry === "repositories" ? repositories : organizations;
  const resourceResponse = (item: GithubWebhook, status = 200) =>
    HttpResponse.json(
      { [envelope]: item },
      { status, headers: { ETag: item.etag } },
    );
  const missing = () =>
    HttpResponse.json({ message: "Webhook not found" }, { status: 404 });
  return [
    http.get(path, ({ request }) => {
      const url = new URL(request.url);
      listRequests.push(url);
      expect(
        [...url.searchParams.keys()].every((key) =>
          ["limit", "offset", "sort", "where"].includes(key),
        ),
      ).toBe(true);
      const where = url.searchParams.get("where");
      const matched = items().filter(
        (item) =>
          item.state !== "archived" &&
          (!where ||
            where.split(",").every((filter) => {
              const [key, ...value] = filter.split(":");
              expect(["name", "organization_name", "remoteci_id"]).toContain(
                key,
              );
              return item[key as keyof typeof item] === value.join(":");
            })),
      );
      const offset = Number(url.searchParams.get("offset"));
      const limit = Number(url.searchParams.get("limit"));
      return HttpResponse.json({
        [registry === "repositories"
          ? "github_repositories"
          : "github_organizations"]: matched.slice(offset, offset + limit),
        _meta: { count: matched.length },
      });
    }),
    http.get(`${path}/:id`, ({ params }) => {
      const item = items().find(
        (item) => item.id === params.id && item.state !== "archived",
      );
      return item ? resourceResponse(item) : missing();
    }),
    http.post(path, async ({ request }) => {
      const body = await capture(request);
      expect(Object.keys(body).sort()).toEqual(
        (registry === "repositories"
          ? ["name", "organization_name", "secret", "state"]
          : ["name", "secret", "state"]
        ).sort(),
      );
      expect(request.headers.has("If-Match")).toBe(false);
      expect(typeof body.name).toBe("string");
      expect(typeof body.secret).toBe("string");
      const created = {
        id: "created-id",
        created_at: repository.created_at,
        updated_at: repository.updated_at,
        name: body.name as string,
        etag: "created-v1",
        state: body.state as GithubWebhook["state"],
        ...(registry === "repositories"
          ? { organization_name: body.organization_name as string }
          : {}),
      };
      items().unshift(created);
      return resourceResponse(created, 201);
    }),
    ...(["put", "delete"] as const).map((method) =>
      http[method](`${path}/:id`, async ({ request, params }) => {
        const body = await capture(request);
        const item = items().find(
          (item) => item.id === params.id && item.state !== "archived",
        );
        if (!item) return missing();
        if (!request.headers.get("If-Match"))
          return HttpResponse.json(
            { message: "If-Match is required" },
            { status: 412 },
          );
        if (request.headers.get("If-Match") !== item.etag)
          return HttpResponse.json(
            { message: "GitHub registry ETag mismatch" },
            { status: 409 },
          );
        if (method === "delete") {
          item.state = "archived";
          return new HttpResponse(null, { status: 204 });
        }
        expect(
          Object.keys(body).every((key) => ["secret", "state"].includes(key)),
        ).toBe(true);
        if (body.state) item.state = body.state as GithubWebhook["state"];
        item.etag = `${registry === "repositories" ? "repo" : "org"}-v${++version}`;
        return resourceResponse(item);
      }),
    ),
  ];
}

beforeEach(() => {
  repositories = [{ ...repository }];
  organizations = [
    {
      id: "organization-id",
      name: "distributedci",
      etag: "org-v1",
      state: "inactive",
      created_at: repository.created_at,
      updated_at: repository.updated_at,
    },
  ];
  version = 1;
  permissions = [{ ...permission }];
  mutations = [];
  listRequests = [];
  server.use(
    http.get(`${root}/remotecis`, () =>
      HttpResponse.json({
        remotecis: [
          { ...remotecis[0], id: remoteciId, name: "Selected remoteci" },
        ],
        _meta: { count: 1 },
      }),
    ),
    ...webhookHandlers("repositories"),
    ...webhookHandlers("organizations"),
    http.get(`${root}/event_permissions`, ({ request }) => {
      const url = new URL(request.url);
      listRequests.push(url);
      const where = url.searchParams.get("where");
      const matched = permissions.filter(
        (item) => !where || where === `remoteci_id:${item.remoteci_id}`,
      );
      const offset = Number(url.searchParams.get("offset"));
      const limit = Number(url.searchParams.get("limit"));
      return HttpResponse.json({
        event_permissions: matched.slice(offset, offset + limit),
        _meta: { count: matched.length },
      });
    }),
    http.post(`${root}/event_permissions`, async ({ request }) => {
      const body = await capture(request);
      const created = {
        ...permission,
        id: "ce5b3835-032f-4378-aed7-19d5b00f0287",
        ...body,
      };
      permissions.unshift(created);
      return HttpResponse.json({ event_permission: created }, { status: 201 });
    }),
    http.put(`${root}/event_permissions/:id`, async ({ request, params }) => {
      const body = await capture(request);
      const item = permissions.find((item) => item.id === params.id)!;
      item.event = body.event as string;
      return HttpResponse.json({ event_permission: item });
    }),
    http.delete(
      `${root}/event_permissions/:id`,
      async ({ request, params }) => {
        await capture(request);
        permissions = permissions.filter((item) => item.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      },
    ),
  );
});

test("webhooks include inactive entries and display the payload URL", async () => {
  renderPage("webhooks");
  expect(await screen.findByText("inactive")).toBeVisible();
  expect(screen.getByText(`${root}/github/webhooks`)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Copy webhook URL" }),
  ).toBeVisible();
  expect(listRequests[0].searchParams.get("sort")).toBe("-created_at,-id");
  expect(listRequests[0].searchParams.get("limit")).toBe("20");
  expect(listRequests[0].searchParams.has("where")).toBe(false);
});

test("creates a webhook, refreshes the list, and clears the secret on reopening", async () => {
  const { user } = renderPage("webhooks");
  await user.click(
    screen.getByRole("button", { name: "Create GitHub webhook" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText(/Repository name/), "67890");
  await user.type(dialog.getByLabelText(/Owner/), "distributedci");
  const secret = dialog.getByLabelText(/^Secret/);
  expect(secret).toHaveAttribute("type", "password");
  await user.type(secret, "private secret");
  await user.selectOptions(dialog.getByLabelText("Status"), "inactive");
  await user.click(dialog.getByRole("button", { name: "Create" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByRole("cell", { name: "67890" })).toBeVisible();
  expect(mutations).toEqual([
    {
      method: "POST",
      ifMatch: null,
      body: {
        name: "67890",
        organization_name: "distributedci",
        secret: "private secret",
        state: "inactive",
      },
    },
  ]);
  await user.click(
    screen.getByRole("button", { name: "Create GitHub webhook" }),
  );
  expect(screen.getByLabelText(/^Secret/)).toHaveValue("");
});

test("editing a webhook omits an empty secret and supports replacing it", async () => {
  const { user } = renderPage("webhooks");
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  let dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByLabelText("Repository name")).toHaveAttribute("readonly");
  expect(dialog.getByLabelText("New secret")).toHaveValue("");
  await user.selectOptions(dialog.getByLabelText("Status"), "active");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByText("active")).toBeVisible();
  expect(mutations[0]).toEqual({
    method: "PUT",
    ifMatch: "repo-v1",
    body: { state: "active" },
  });
  await user.click(screen.getByRole("button", { name: "Edit" }));
  dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText("New secret"), "replacement secret");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(mutations).toHaveLength(2));
  expect(mutations[1]).toEqual({
    method: "PUT",
    ifMatch: "repo-v2",
    body: { secret: "replacement secret" },
  });
});

test.each(["", "bad/name"])(
  "rejects invalid repository name '%s' before submitting",
  async (value) => {
    const { user } = renderPage("webhooks");
    await user.click(
      screen.getByRole("button", { name: "Create GitHub webhook" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    if (value) await user.type(dialog.getByLabelText(/Repository name/), value);
    await user.click(dialog.getByRole("button", { name: "Create" }));
    expect(
      await dialog.findByText(
        value ? /Enter a name of 1 to 255 Unicode/ : "Name is required",
      ),
    ).toBeVisible();
    expect(dialog.getByText("Secret is required")).toBeVisible();
    expect(mutations).toHaveLength(0);
  },
);

test("a conflict keeps the webhook form and its values open for correction", async () => {
  server.use(
    http.post(`${root}/github/webhooks/repositories`, () =>
      HttpResponse.json(
        { message: "Repository already exists" },
        { status: 409 },
      ),
    ),
  );
  const { user } = renderPage("webhooks");
  await user.click(
    screen.getByRole("button", { name: "Create GitHub webhook" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText(/Repository name/), "12345");
  await user.type(dialog.getByLabelText(/Owner/), "distributedci");
  await user.type(dialog.getByLabelText(/^Secret/), "private secret");
  await user.click(dialog.getByRole("button", { name: "Create" }));
  expect(await dialog.findByText("Repository already exists")).toBeVisible();
  expect(dialog.getByLabelText(/^Secret/)).toHaveValue("private secret");
  expect(dialog.getByRole("button", { name: "Create" })).toBeEnabled();
  expect(
    dialog.queryByRole("button", { name: "Reload latest version" }),
  ).not.toBeInTheDocument();
});

test("creates a permission with a searched remoteci and preserves the event pattern", async () => {
  const { user } = renderPage("event-permissions");
  await user.click(
    screen.getByRole("button", { name: "Create event permission" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.click(
    dialog.getByRole("button", { name: "Toggle permission-remoteci select" }),
  );
  await user.click(
    await screen.findByRole("option", { name: "Selected remoteci" }),
  );
  const event = " github.distributedci.*.# ";
  await user.type(dialog.getByLabelText(/Event pattern/), event);
  await user.click(dialog.getByRole("button", { name: "Create" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(mutations[0]).toEqual({
    method: "POST",
    ifMatch: null,
    body: { remoteci_id: remoteciId, event },
  });
  expect(await screen.findByText(event.trim())).toBeVisible();
});

test("permissions support UUID entry and clear the remoteci when switching modes", async () => {
  const { user } = renderPage("event-permissions");
  await user.click(
    screen.getByRole("button", { name: "Create event permission" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("radio", { name: "Enter UUID" }));
  await user.type(
    dialog.getByRole("textbox", { name: "Remoteci UUID" }),
    remoteciId,
  );
  await user.click(dialog.getByRole("radio", { name: "Search remotecis" }));
  await user.click(dialog.getByRole("button", { name: "Create" }));
  expect(await dialog.findByText("Remoteci is required")).toBeVisible();
  expect(dialog.getByText("Event pattern is required")).toBeVisible();
  await user.click(dialog.getByRole("radio", { name: "Enter UUID" }));
  expect(dialog.getByRole("textbox", { name: "Remoteci UUID" })).toHaveValue(
    "",
  );
  await user.type(
    dialog.getByRole("textbox", { name: "Remoteci UUID" }),
    remoteciId,
  );
  await user.type(dialog.getByLabelText(/Event pattern/), "#");
  await user.click(dialog.getByRole("button", { name: "Create" }));
  await waitFor(() => expect(mutations).toHaveLength(1));
  expect(mutations[0].body).toEqual({ remoteci_id: remoteciId, event: "#" });
});

test("permission editing sends only the event and refreshes the table", async () => {
  permissions[0].state = "inactive";
  const { user } = renderPage("event-permissions");
  expect(await screen.findByText("inactive")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByLabelText(/Remoteci/)).toHaveAttribute("readonly");
  expect(dialog.queryByLabelText("Status")).not.toBeInTheDocument();
  const event = dialog.getByLabelText(/Event pattern/);
  await user.clear(event);
  await user.type(event, "dci.topic.*.component.created");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(
    await screen.findByText("dci.topic.*.component.created"),
  ).toBeVisible();
  expect(mutations[0]).toEqual({
    method: "PUT",
    ifMatch: null,
    body: { event: "dci.topic.*.component.created" },
  });
});

test("invalid UUIDs and oversized patterns do not submit", async () => {
  const { user } = renderPage("event-permissions");
  await user.click(
    screen.getByRole("button", { name: "Create event permission" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("radio", { name: "Enter UUID" }));
  await user.type(
    dialog.getByRole("textbox", { name: "Remoteci UUID" }),
    "not-a-uuid",
  );
  await user.type(dialog.getByLabelText(/Event pattern/), "a".repeat(256));
  await user.click(dialog.getByRole("button", { name: "Create" }));
  expect(await dialog.findByText("Enter a valid remoteci UUID")).toBeVisible();
  expect(
    dialog.getByText("Event pattern must contain 1 to 255 UTF-8 bytes"),
  ).toBeVisible();
  expect(mutations).toHaveLength(0);
});

test.each(["webhooks", "event-permissions"] as const)(
  "%s deletion is confirmed, accepts HTTP 204, and refreshes",
  async (page) => {
    const { user } = renderPage(page);
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(mutations).toHaveLength(0);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(mutations).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(
      await screen.findByText(
        page === "webhooks"
          ? "There are no GitHub webhooks"
          : "There are no event permissions",
      ),
    ).toBeVisible();
    expect(mutations).toEqual([
      { method: "DELETE", ifMatch: page === "webhooks" ? "repo-v1" : null },
    ]);
  },
);

test.each(["webhooks", "event-permissions"] as const)(
  "%s load failures have a working retry",
  async (page) => {
    let fail = true;
    const path =
      page === "webhooks"
        ? "github/webhooks/repositories"
        : "event_permissions";
    server.use(
      http.get(`${root}/${path}`, () =>
        fail
          ? HttpResponse.json({ message: "Unavailable" }, { status: 503 })
          : HttpResponse.json({
              github_repositories: [],
              event_permissions: [],
              _meta: { count: 0 },
            }),
      ),
    );
    const { user } = renderPage(page);
    expect(await screen.findByText(/Unable to load/)).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/There are no/)).toBeVisible();
  },
);

test("webhook pagination and filters survive in the URL and reset to the first page", async () => {
  repositories = Array.from({ length: 21 }, (_, index) => ({
    ...repository,
    id: `repository-${index}`,
    name: String(index + 1),
  }));
  const { user } = renderPage("webhooks", "?limit=20&offset=20");
  expect(await screen.findByRole("cell", { name: "21" })).toBeVisible();
  await user.type(screen.getByLabelText("Repository name"), "1");
  await user.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent("offset=0"),
  );
  await waitFor(() =>
    expect(listRequests.at(-1)?.searchParams.get("where")).toBe("name:1"),
  );
  expect(await screen.findByRole("cell", { name: "1" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear filter" }));
  await waitFor(() =>
    expect(listRequests.at(-1)?.searchParams.has("where")).toBe(false),
  );
});

test("deleting the last entry on a later page returns to a valid page", async () => {
  repositories = Array.from({ length: 21 }, (_, index) => ({
    ...repository,
    id: `repository-${index}`,
    name: String(index + 1),
  }));
  const { user } = renderPage("webhooks", "?limit=20&offset=20");
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }),
  );
  await waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent("offset=0"),
  );
  expect(await screen.findByRole("cell", { name: "1" })).toBeVisible();
});

test("permissions restore and clear a UUID filter and distinguish no matches", async () => {
  const missingId = "c6a899ef-e466-488e-a205-9e31f51c1351";
  const { user } = renderPage("event-permissions", `?remoteci_id=${missingId}`);
  expect(
    await screen.findByText("No event permissions match your filter"),
  ).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Remoteci UUID" })).toHaveValue(
    missingId,
  );
  await user.click(screen.getByRole("button", { name: "Clear filter" }));
  expect(await screen.findByText(permission.event)).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Enter UUID" }));
  await user.type(
    screen.getByRole("textbox", { name: "Remoteci UUID" }),
    remoteciId,
  );
  await user.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() =>
    expect(listRequests.at(-1)?.searchParams.get("where")).toBe(
      `remoteci_id:${remoteciId}`,
    ),
  );
});

test("a pending webhook submission is disabled and cannot be duplicated", async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const submitted = vi.fn();
  server.use(
    http.post(`${root}/github/webhooks/repositories`, async () => {
      submitted();
      await pending;
      return HttpResponse.json(
        { github_repository: repository },
        { status: 201 },
      );
    }),
  );
  const { user } = renderPage("webhooks");
  await user.click(
    screen.getByRole("button", { name: "Create GitHub webhook" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText(/Repository name/), "12345");
  await user.type(dialog.getByLabelText(/Owner/), "distributedci");
  await user.type(dialog.getByLabelText(/^Secret/), "private secret");
  const submit = dialog.getByRole("button", { name: "Create" });
  await user.click(submit);
  await waitFor(() => expect(submit).toBeDisabled());
  await user.click(submit);
  expect(submitted).toHaveBeenCalledTimes(1);
  finish();
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

test("permission conflicts keep the edited pattern available for correction", async () => {
  server.use(
    http.put(`${root}/event_permissions/:id`, () =>
      HttpResponse.json(
        { message: "Permission already exists" },
        { status: 409 },
      ),
    ),
  );
  const { user } = renderPage("event-permissions");
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog"));
  const input = dialog.getByLabelText(/Event pattern/);
  await user.clear(input);
  await user.type(input, "dci.topic.#.component.created");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  expect(await dialog.findByText("Permission already exists")).toBeVisible();
  expect(input).toHaveValue("dci.topic.#.component.created");
  expect(screen.getByText(permission.event)).toBeVisible();
});

test.each(["webhooks", "event-permissions"] as const)(
  "%s deletion errors keep the confirmation open and allow retrying",
  async (page) => {
    let fail = true;
    const path =
      page === "webhooks"
        ? "github/webhooks/repositories"
        : "event_permissions";
    server.use(
      http.delete(`${root}/${path}/:id`, () => {
        if (fail)
          return HttpResponse.json(
            { message: "Unable to delete" },
            { status: 503 },
          );
        repositories = [];
        permissions = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderPage(page);
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Delete" }));
    expect(await dialog.findByText("Unable to delete")).toBeVisible();
    fail = false;
    await user.click(dialog.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(/There are no/)).toBeVisible();
  },
);

test("changing page and page size updates the request and URL", async () => {
  repositories = Array.from({ length: 21 }, (_, index) => ({
    ...repository,
    id: `repository-${index}`,
    name: String(index + 1),
  }));
  const { user } = renderPage("webhooks");
  await screen.findByRole("cell", { name: "1" });
  await user.click(screen.getByRole("button", { name: "Go to next page" }));
  expect(await screen.findByRole("cell", { name: "21" })).toBeVisible();
  expect(screen.getByTestId("location")).toHaveTextContent("offset=20");
  await user.click(screen.getByRole("button", { name: "Items per page" }));
  await user.click(screen.getByRole("menuitem", { name: "10 per page" }));
  await waitFor(() => {
    expect(listRequests.at(-1)?.searchParams.get("limit")).toBe("10");
    expect(listRequests.at(-1)?.searchParams.get("offset")).toBe("0");
  });
  expect(screen.getByTestId("location")).toHaveTextContent("limit=10");
});

test("the permission filter can use remoteci search", async () => {
  const { user } = renderPage("event-permissions");
  await user.click(
    screen.getByRole("button", { name: "Toggle remoteci-filter select" }),
  );
  await user.click(
    await screen.findByRole("option", { name: "Selected remoteci" }),
  );
  await user.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() =>
    expect(listRequests.at(-1)?.searchParams.get("where")).toBe(
      `remoteci_id:${remoteciId}`,
    ),
  );
  expect(screen.getByTestId("location")).toHaveTextContent(
    `remoteci_id%3A${remoteciId}`,
  );
});

test("a delayed response shows loading before an empty list", async () => {
  server.use(
    http.get(`${root}/github/webhooks/repositories`, async () => {
      await delay(100);
      return HttpResponse.json({
        github_repositories: [],
        _meta: { count: 0 },
      });
    }),
  );
  renderPage("webhooks");
  expect(
    screen.queryByText("There are no GitHub webhooks"),
  ).not.toBeInTheDocument();
  expect(await screen.findByText("There are no GitHub webhooks")).toBeVisible();
});

test("organization webhooks support create, edit, and delete with their own envelopes and versions", async () => {
  const { user } = renderPage("webhooks", "?tab=organizations");
  expect(
    await screen.findByRole("cell", { name: "distributedci" }),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Create GitHub organization webhook" }),
  );
  let dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryByLabelText(/Owner/)).not.toBeInTheDocument();
  await user.type(dialog.getByLabelText(/Organization name/), "OtherOrg");
  await user.type(dialog.getByLabelText(/^Secret/), "organization secret");
  await user.selectOptions(dialog.getByLabelText("Status"), "inactive");
  await user.click(dialog.getByRole("button", { name: "Create" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const row = () =>
    within(screen.getByRole("cell", { name: "OtherOrg" }).closest("tr")!);
  await user.click(row().getByRole("button", { name: "Edit" }));
  dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByLabelText("Organization name")).toHaveAttribute(
    "readonly",
  );
  expect(dialog.getByLabelText("New secret")).toHaveValue("");
  await user.selectOptions(dialog.getByLabelText("Status"), "active");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(mutations[0].body).toEqual({
    name: "OtherOrg",
    secret: "organization secret",
    state: "inactive",
  });
  expect(mutations[1]).toEqual({
    method: "PUT",
    ifMatch: "created-v1",
    body: { state: "active" },
  });
  await user.click(row().getByRole("button", { name: "Delete" }));
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("cell", { name: "OtherOrg" }),
    ).not.toBeInTheDocument(),
  );
  expect(mutations[2]).toEqual({ method: "DELETE", ifMatch: "org-v2" });
});

test("switching tabs resets filters and offsets but preserves the page size", async () => {
  const { user } = renderPage(
    "webhooks",
    "?limit=10&offset=10&where=name:missing",
  );
  await screen.findByText("No GitHub webhooks match your filter");
  await user.click(screen.getByRole("tab", { name: "Organizations" }));
  expect(
    await screen.findByRole("cell", { name: "distributedci" }),
  ).toBeVisible();
  expect(screen.getByRole("tab", { name: "Organizations" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByTestId("location")).toHaveTextContent(
    "tab=organizations&limit=10&offset=0",
  );
  expect(screen.getByLabelText("Organization name")).toHaveValue("");
  expect(listRequests.at(-1)?.searchParams.has("where")).toBe(false);
  await user.click(screen.getByRole("tab", { name: "Repositories" }));
  expect(await screen.findByRole("cell", { name: "dci-ui" })).toBeVisible();
  expect(screen.getByTestId("location")).not.toHaveTextContent(
    "tab=organizations",
  );
});

test("repository name and owner filters are combined and safely URL encoded", async () => {
  repositories = [
    { ...repository, organization_name: "Owner & Co", name: "é+#repo" },
    {
      ...repository,
      id: "another",
      organization_name: "SomeoneElse",
      name: "é+#repo",
    },
  ];
  const { user } = renderPage("webhooks");
  await screen.findAllByRole("cell", { name: "é+#repo" });
  await user.type(screen.getByLabelText("Owner"), "Owner & Co");
  await user.type(screen.getByLabelText("Repository name"), "é+#repo");
  await user.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() =>
    expect(screen.getAllByRole("cell", { name: "é+#repo" })).toHaveLength(1),
  );
  expect(listRequests.at(-1)?.searchParams.get("where")).toBe(
    "name:é+#repo,organization_name:Owner & Co",
  );
  expect(screen.queryByText("SomeoneElse")).not.toBeInTheDocument();
});

test("the organization filter restores from a direct URL and can be cleared", async () => {
  const { user } = renderPage(
    "webhooks",
    "?tab=organizations&where=name:Missing",
  );
  expect(
    await screen.findByText(
      "No GitHub organization webhooks match your filter",
    ),
  ).toBeVisible();
  expect(screen.getByLabelText("Organization name")).toHaveValue("Missing");
  await user.click(screen.getByRole("button", { name: "Clear filter" }));
  expect(
    await screen.findByRole("cell", { name: "distributedci" }),
  ).toBeVisible();
  expect(screen.getByTestId("location")).toHaveTextContent("tab=organizations");
});

test.each(["repositories", "organizations"] as const)(
  "%s edit conflicts discard the draft only on explicit reload and then use the new ETag",
  async (registry) => {
    const item =
      registry === "repositories" ? repositories[0] : organizations[0];
    const { user } = renderPage(
      "webhooks",
      registry === "organizations" ? "?tab=organizations" : "",
    );
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText("New secret"), "draft secret");
    await user.selectOptions(dialog.getByLabelText("Status"), "active");
    // Another client updates the registration after this form opened.
    item.etag = "concurrent-v2";
    await user.click(dialog.getByRole("button", { name: "Save" }));
    expect(
      await dialog.findByText("GitHub registry ETag mismatch"),
    ).toBeVisible();
    expect(dialog.getByLabelText("New secret")).toHaveValue("draft secret");
    expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(mutations).toHaveLength(1);
    expect(
      dialog.getByText(/Reloading discards all unsaved changes/),
    ).toBeVisible();
    await user.click(
      dialog.getByRole("button", { name: "Reload latest version" }),
    );
    await waitFor(() =>
      expect(dialog.getByLabelText("New secret")).toHaveValue(""),
    );
    expect(dialog.getByLabelText("Status")).toHaveValue("inactive");
    expect(mutations).toHaveLength(1);
    await user.type(dialog.getByLabelText("New secret"), "reviewed secret");
    await user.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mutations[1]).toEqual({
      method: "PUT",
      ifMatch: "concurrent-v2",
      body: { secret: "reviewed secret" },
    });
  },
);

test.each(["repositories", "organizations"] as const)(
  "%s deletion conflicts require a reload and another confirmation",
  async (registry) => {
    const item =
      registry === "repositories" ? repositories[0] : organizations[0];
    const { user } = renderPage(
      "webhooks",
      registry === "organizations" ? "?tab=organizations" : "",
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    item.etag = "concurrent-delete-v2";
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Delete" }));
    expect(
      await dialog.findByText("GitHub registry ETag mismatch"),
    ).toBeVisible();
    expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled();
    await user.click(
      dialog.getByRole("button", { name: "Reload latest version" }),
    );
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Delete" })).toBeEnabled(),
    );
    expect(mutations).toHaveLength(1);
    await user.click(dialog.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mutations[1]).toEqual({
      method: "DELETE",
      ifMatch: "concurrent-delete-v2",
    });
  },
);

test.each(["Edit", "Delete"])(
  "412 on %s exposes reload without automatically retrying",
  async (action) => {
    const handler = action === "Edit" ? http.put : http.delete;
    server.use(
      handler(
        `${root}/github/webhooks/repositories/:id`,
        async ({ request }) => {
          await capture(request);
          return HttpResponse.json(
            { message: "Version precondition failed" },
            { status: 412 },
          );
        },
      ),
    );
    const { user } = renderPage("webhooks");
    await user.click(await screen.findByRole("button", { name: action }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(
      dialog.getByRole("button", {
        name: action === "Edit" ? "Save" : "Delete",
      }),
    );
    expect(
      await dialog.findByText("Version precondition failed"),
    ).toBeVisible();
    expect(
      dialog.getByRole("button", { name: "Reload latest version" }),
    ).toBeEnabled();
    expect(mutations).toHaveLength(1);
  },
);

test.each(["Edit", "Delete"])(
  "404 during %s refreshes the list and keeps the dialog available to close",
  async (action) => {
    const { user } = renderPage("webhooks");
    await user.click(await screen.findByRole("button", { name: action }));
    repositories = [];
    const dialog = within(screen.getByRole("dialog"));
    const submit = dialog.getByRole("button", {
      name: action === "Edit" ? "Save" : "Delete",
    });
    await user.click(submit);
    expect(
      await dialog.findByText(/This webhook no longer exists/),
    ).toBeVisible();
    expect(submit).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(
      await screen.findByText("There are no GitHub webhooks"),
    ).toBeVisible();
  },
);

test("a failed version reload preserves the draft and can be retried", async () => {
  let fail = true;
  server.use(
    http.get(`${root}/github/webhooks/repositories/:id`, () =>
      fail
        ? HttpResponse.json({ message: "Reload unavailable" }, { status: 503 })
        : HttpResponse.json(
            { github_repository: repositories[0] },
            { headers: { ETag: repositories[0].etag } },
          ),
    ),
  );
  const { user } = renderPage("webhooks");
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText("New secret"), "draft");
  repositories[0].etag = "updated-v2";
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await user.click(
    await dialog.findByRole("button", { name: "Reload latest version" }),
  );
  expect(await dialog.findByText("Reload unavailable")).toBeVisible();
  expect(dialog.getByLabelText("New secret")).toHaveValue("draft");
  fail = false;
  await user.click(
    dialog.getByRole("button", { name: "Reload latest version" }),
  );
  await waitFor(() =>
    expect(dialog.getByLabelText("New secret")).toHaveValue(""),
  );
  expect(mutations).toHaveLength(1);
});

test("a webhook removed before a version reload refreshes the list without another mutation", async () => {
  const { user } = renderPage("webhooks");
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog"));
  repositories[0].etag = "changed-v2";
  await user.click(dialog.getByRole("button", { name: "Save" }));
  const reload = await dialog.findByRole("button", {
    name: "Reload latest version",
  });
  repositories = [];
  await user.click(reload);
  expect(
    await dialog.findByText(/This webhook no longer exists/),
  ).toBeVisible();
  expect(mutations).toHaveLength(1);
  await user.click(dialog.getByRole("button", { name: "Cancel" }));
  expect(await screen.findByText("There are no GitHub webhooks")).toBeVisible();
});
