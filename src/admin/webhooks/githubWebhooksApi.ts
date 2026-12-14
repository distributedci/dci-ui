import { api } from "api";
import { createListSearch, type AdminListParams } from "admin/events/list";
import type {
  CreateGithubRepository,
  GithubRepositoriesResponse,
  GithubRepository,
  UpdateGithubRepository,
} from "./types";

const path = "/github/webhooks/repositories";
const tags = [{ type: "GithubRepository", id: "LIST" }] as const;

export const githubWebhooksApi = api
  .enhanceEndpoints({ addTagTypes: ["GithubRepository"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      listGithubRepositories: builder.query<
        GithubRepositoriesResponse,
        AdminListParams
      >({
        query: (params) =>
          `${path}${createListSearch(params, "repository_id")}`,
        providesTags: tags,
      }),
      createGithubRepository: builder.mutation<
        GithubRepository,
        CreateGithubRepository
      >({
        query: (body) => ({ url: path, method: "POST", body }),
        transformResponse: (response: {
          github_repository: GithubRepository;
        }) => response.github_repository,
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
      updateGithubRepository: builder.mutation<
        GithubRepository,
        { id: string; values: UpdateGithubRepository }
      >({
        query: ({ id, values }) => ({
          url: `${path}/${id}`,
          method: "PUT",
          body: values,
        }),
        transformResponse: (response: {
          github_repository: GithubRepository;
        }) => response.github_repository,
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
      deleteGithubRepository: builder.mutation<null, string>({
        query: (id) => ({ url: `${path}/${id}`, method: "DELETE" }),
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
    }),
  });

export const {
  useListGithubRepositoriesQuery,
  useCreateGithubRepositoryMutation,
  useUpdateGithubRepositoryMutation,
  useDeleteGithubRepositoryMutation,
} = githubWebhooksApi;
