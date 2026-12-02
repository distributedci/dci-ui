import { screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, vi } from "vitest";
import { useLocation } from "react-router";
import { renderWithProviders } from "__tests__/renders";
import { server } from "__tests__/node";
import { remotecis } from "__tests__/data";
import AdminWebhooksPage from "admin/webhooks/AdminWebhooksPage";
import AdminEventPermissionsPage from "admin/eventPermissions/AdminEventPermissionsPage";
import type { GithubRepository } from "admin/webhooks/types";
import type { EventPermission } from "admin/eventPermissions/types";

const root = "https://api.distributed-ci.io/api/v1";
const repositoryId = "ae5b3835-032f-4378-aed7-19d5b00f0287";
const permissionId = "fe5b3835-032f-4378-aed7-19d5b00f0287";
const remoteciId = "d6a899ef-e466-488e-a205-9e31f51c1351";
const repository: GithubRepository = {
  id: repositoryId,
  repository_id: 12345,
  state: "inactive",
  created_at: "2026-12-01T12:00:00",
  updated_at: "2026-12-01T12:00:00",
};
const permission: EventPermission = {
  id: permissionId,
  remoteci_id: remoteciId,
  event: "github.repository.12345.#",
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
let permissions: EventPermission[];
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

beforeEach(() => {
  repositories = [{ ...repository }];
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
    http.get(`${root}/github/webhooks/repositories`, ({ request }) => {
      const url = new URL(request.url);
      listRequests.push(url);
      const where = url.searchParams.get("where");
      const matched = repositories.filter(
        (item) => !where || where === `repository_id:${item.repository_id}`,
      );
      const offset = Number(url.searchParams.get("offset"));
      const limit = Number(url.searchParams.get("limit"));
      return HttpResponse.json({
        github_repositories: matched.slice(offset, offset + limit),
        _meta: { count: matched.length },
      });
    }),
    http.post(`${root}/github/webhooks/repositories`, async ({ request }) => {
      const body = await capture(request);
      const created = {
        ...repository,
        id: "be5b3835-032f-4378-aed7-19d5b00f0287",
        repository_id: body.repository_id as number,
        state: body.state as GithubRepository["state"],
      };
      repositories.unshift(created);
      return HttpResponse.json({ github_repository: created }, { status: 201 });
    }),
    http.put(
      `${root}/github/webhooks/repositories/:id`,
      async ({ request, params }) => {
        const body = await capture(request);
        const item = repositories.find((item) => item.id === params.id)!;
        if (body.state) item.state = body.state as GithubRepository["state"];
        return HttpResponse.json({ github_repository: item });
      },
    ),
    http.delete(
      `${root}/github/webhooks/repositories/:id`,
      async ({ request, params }) => {
        await capture(request);
        repositories = repositories.filter((item) => item.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      },
    ),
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
  await user.type(dialog.getByLabelText(/GitHub repository ID/), "67890");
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
        repository_id: 67890,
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
  expect(dialog.getByLabelText("GitHub repository ID")).toHaveAttribute(
    "readonly",
  );
  expect(dialog.getByLabelText("New secret")).toHaveValue("");
  await user.selectOptions(dialog.getByLabelText("Status"), "active");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByText("active")).toBeVisible();
  expect(mutations[0]).toEqual({
    method: "PUT",
    ifMatch: null,
    body: { state: "active" },
  });
  await user.click(screen.getByRole("button", { name: "Edit" }));
  dialog = within(screen.getByRole("dialog"));
  await user.type(dialog.getByLabelText("New secret"), "replacement secret");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(mutations).toHaveLength(2));
  expect(mutations[1]).toEqual({
    method: "PUT",
    ifMatch: null,
    body: { state: "active", secret: "replacement secret" },
  });
});

test.each(["", "0", "-1", "1.5", "9007199254740992"])(
  "rejects invalid repository ID '%s' before submitting",
  async (value) => {
    const { user } = renderPage("webhooks");
    await user.click(
      screen.getByRole("button", { name: "Create GitHub webhook" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    if (value)
      await user.type(dialog.getByLabelText(/GitHub repository ID/), value);
    await user.click(dialog.getByRole("button", { name: "Create" }));
    expect(
      await dialog.findByText(
        value
          ? /Enter a positive whole number/
          : "GitHub repository ID is required",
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
  await user.type(dialog.getByLabelText(/GitHub repository ID/), "12345");
  await user.type(dialog.getByLabelText(/^Secret/), "private secret");
  await user.click(dialog.getByRole("button", { name: "Create" }));
  expect(await dialog.findByText("Repository already exists")).toBeVisible();
  expect(dialog.getByLabelText(/^Secret/)).toHaveValue("private secret");
  expect(dialog.getByRole("button", { name: "Create" })).toBeEnabled();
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
  const event = " github.repository.*.# ";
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
  await user.type(event, "component.*.#");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByText("component.*.#")).toBeVisible();
  expect(mutations[0]).toEqual({
    method: "PUT",
    ifMatch: null,
    body: { event: "component.*.#" },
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
    dialog.getByText("Event pattern must be at most 255 characters"),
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
    expect(mutations).toEqual([{ method: "DELETE", ifMatch: null }]);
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
    repository_id: index + 1,
  }));
  const { user } = renderPage("webhooks", "?limit=20&offset=20");
  expect(await screen.findByRole("cell", { name: "21" })).toBeVisible();
  await user.type(screen.getByLabelText("GitHub repository ID"), "1");
  await user.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() =>
    expect(screen.getByTestId("location")).toHaveTextContent(
      "offset=0&repository_id=1",
    ),
  );
  await waitFor(() =>
    expect(listRequests.at(-1)?.searchParams.get("where")).toBe(
      "repository_id:1",
    ),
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
    repository_id: index + 1,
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
  await user.type(dialog.getByLabelText(/GitHub repository ID/), "12345");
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
  await user.type(input, "component.#");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  expect(await dialog.findByText("Permission already exists")).toBeVisible();
  expect(input).toHaveValue("component.#");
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
    repository_id: index + 1,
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
    `remoteci_id=${remoteciId}`,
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
