export type GithubRegistry = "repositories" | "organizations";
export interface GithubOrganization {
  id: string;
  etag: string;
  name: string;
  state: "active" | "inactive" | "archived";
  created_at: string;
  updated_at: string;
}
export interface GithubRepository extends GithubOrganization {
  organization_name: string;
}
export type GithubWebhook = GithubOrganization | GithubRepository;
export interface CreateGithubOrganization {
  name: string;
  secret: string;
  state: "active" | "inactive";
}
export interface CreateGithubRepository extends CreateGithubOrganization {
  organization_name: string;
}
export interface UpdateGithubWebhook {
  secret?: string;
  state?: "active" | "inactive";
}
export interface GithubWebhooksResponse {
  webhooks: GithubWebhook[];
  _meta: { count: number };
}

export interface GithubRepositoriesResponse {
  github_repositories: GithubRepository[];
  _meta: { count: number };
}
export interface GithubOrganizationsResponse {
  github_organizations: GithubOrganization[];
  _meta: { count: number };
}
