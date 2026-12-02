export interface GithubRepository {
  id: string;
  repository_id: number;
  state: "active" | "inactive" | "archived";
  created_at: string;
  updated_at: string;
}

export interface CreateGithubRepository {
  repository_id: number;
  secret: string;
  state: "active" | "inactive";
}

export interface UpdateGithubRepository {
  secret?: string;
  state?: "active" | "inactive";
}

export interface GithubRepositoriesResponse {
  github_repositories: GithubRepository[];
  _meta: { count: number };
}
