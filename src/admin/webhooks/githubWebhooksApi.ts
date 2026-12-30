import { api } from "api";
import { createListSearch, type AdminListParams } from "services/adminList";
import type {
  CreateGithubOrganization,
  CreateGithubRepository,
  GithubRegistry,
  GithubRepositoriesResponse,
  GithubOrganizationsResponse,
  GithubWebhook,
  GithubWebhooksResponse,
  UpdateGithubWebhook,
} from "./types";

interface ResourceKey {
  registry: GithubRegistry;
  id: string;
}
type VersionedResource = ResourceKey & { etag: string };
type CreateRegistration =
  | { registry: "repositories"; values: CreateGithubRepository }
  | { registry: "organizations"; values: CreateGithubOrganization };
const path = (registry: GithubRegistry) => `/github/webhooks/${registry}`;
const tag = (registry: GithubRegistry) => [
  { type: "GithubWebhook" as const, id: registry },
];
type ResourceResponse =
  { github_repository: GithubWebhook } | { github_organization: GithubWebhook };
const unwrapResource = (response: ResourceResponse) =>
  "github_repository" in response
    ? response.github_repository
    : response.github_organization;

export const githubWebhooksApi = api
  .enhanceEndpoints({ addTagTypes: ["GithubWebhook"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      listGithubWebhooks: builder.query<
        GithubWebhooksResponse,
        { registry: GithubRegistry; params: AdminListParams }
      >({
        query: ({ registry, params }) =>
          `${path(registry)}${createListSearch(params)}`,
        transformResponse: (
          response: GithubRepositoriesResponse | GithubOrganizationsResponse,
        ) => ({
          webhooks:
            "github_repositories" in response
              ? response.github_repositories
              : response.github_organizations,
          _meta: response._meta,
        }),
        providesTags: (_result, _error, { registry }) => tag(registry),
      }),
      getGithubWebhook: builder.query<GithubWebhook, ResourceKey>({
        query: ({ registry, id }) => `${path(registry)}/${id}`,
        transformResponse: unwrapResource,
      }),
      createGithubWebhook: builder.mutation<GithubWebhook, CreateRegistration>({
        query: ({ registry, values }) => ({
          url: path(registry),
          method: "POST",
          body: values,
        }),
        transformResponse: unwrapResource,
        invalidatesTags: (_result, error, { registry }) =>
          error ? [] : tag(registry),
      }),
      updateGithubWebhook: builder.mutation<
        GithubWebhook,
        VersionedResource & { values: UpdateGithubWebhook }
      >({
        query: ({ registry, id, etag, values }) => ({
          url: `${path(registry)}/${id}`,
          method: "PUT",
          headers: { "If-Match": etag },
          body: values,
        }),
        transformResponse: unwrapResource,
        invalidatesTags: (_result, error, { registry }) =>
          !error || error.status === 404 ? tag(registry) : [],
      }),
      deleteGithubWebhook: builder.mutation<null, VersionedResource>({
        query: ({ registry, id, etag }) => ({
          url: `${path(registry)}/${id}`,
          method: "DELETE",
          headers: { "If-Match": etag },
        }),
        invalidatesTags: (_result, error, { registry }) =>
          !error || error.status === 404 ? tag(registry) : [],
      }),
    }),
  });
export const {
  useListGithubWebhooksQuery,
  useLazyGetGithubWebhookQuery,
  useCreateGithubWebhookMutation,
  useUpdateGithubWebhookMutation,
  useDeleteGithubWebhookMutation,
} = githubWebhooksApi;
