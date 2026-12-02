import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { vi } from "vitest";
import App from "App";
import { server } from "__tests__/node";
import { identity } from "__tests__/data";
import { renderWithProviders } from "__tests__/renders";
import { buildCurrentUser } from "auth/authApi";

vi.mock("jobs/JobsPage", () => ({ default: () => <p>Jobs home</p> }));

const root = "https://api.distributed-ci.io/api/v1";

function renderAs(teamName: string, path: string) {
  const team = { ...Object.values(identity.teams)[0], name: teamName };
  const userIdentity = { ...identity, teams: { [team.id]: team } };
  server.use(
    http.get(`${root}/identity`, () =>
      HttpResponse.json({ identity: userIdentity }),
    ),
    http.get(`${root}/github/webhooks/repositories`, () =>
      HttpResponse.json({ github_repositories: [], _meta: { count: 0 } }),
    ),
    http.get(`${root}/github/webhooks/organizations`, () =>
      HttpResponse.json({ github_organizations: [], _meta: { count: 0 } }),
    ),
    http.get(`${root}/event_permissions`, () =>
      HttpResponse.json({ event_permissions: [], _meta: { count: 0 } }),
    ),
    http.get(`${root}/remotecis`, () =>
      HttpResponse.json({ remotecis: [], _meta: { count: 0 } }),
    ),
  );
  return renderWithProviders(<App />, {
    initialEntries: [path],
    preloadedState: {
      auth: { currentUser: buildCurrentUser(userIdentity, null) },
    },
  });
}

test.each([
  ["admin", "/admin/webhooks", "GitHub webhooks"],
  ["EPM", "/admin/webhooks", "GitHub webhooks"],
  ["admin", "/admin/webhooks?tab=organizations", "GitHub webhooks"],
  ["EPM", "/admin/webhooks?tab=organizations", "GitHub webhooks"],
  ["admin", "/admin/event-permissions", "Event permissions"],
  ["EPM", "/admin/event-permissions", "Event permissions"],
])(
  "%s can access %s and both navigation entries",
  async (role, path, title) => {
    const { user } = renderAs(role, path);
    expect(
      await screen.findByRole("heading", { name: title, level: 1 }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Global navigation" }));
    const navigation = within(screen.getByRole("navigation", { name: "Nav" }));
    expect(
      navigation.getByRole("link", { name: "GitHub webhooks" }),
    ).toHaveAttribute("href", "/admin/webhooks");
    expect(
      navigation.getByRole("link", { name: "Event permissions" }),
    ).toHaveAttribute("href", "/admin/event-permissions");
  },
);

test.each([
  ["Partner", "/admin/webhooks"],
  ["Partner", "/admin/webhooks?tab=organizations"],
  ["Red Hat", "/admin/webhooks?tab=organizations"],
  ["Partner", "/admin/event-permissions"],
  ["Red Hat", "/admin/webhooks"],
  ["Red Hat", "/admin/event-permissions"],
])("%s is redirected away from %s", async (role, path) => {
  renderAs(role, path);
  expect(await screen.findByText("Jobs home")).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "GitHub webhooks" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Event permissions" }),
  ).not.toBeInTheDocument();
});

test.each(["admin", "EPM"])(
  "%s has both cards on the admin home",
  async (role) => {
    renderAs(role, "/admin");
    expect(
      await screen.findByRole("heading", { name: "Admin page" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "GitHub webhooks" }),
    ).toHaveAttribute("href", "/admin/webhooks");
    expect(
      screen.getByRole("link", { name: "Event permissions" }),
    ).toHaveAttribute("href", "/admin/event-permissions");
  },
);
