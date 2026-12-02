import { useState } from "react";
import { useAppDispatch } from "store";
import {
  githubWebhooksApi,
  useLazyGetGithubWebhookQuery,
} from "./githubWebhooksApi";
import type { GithubRegistry, GithubWebhook } from "./types";

export function errorStatus(error: unknown) {
  return error && typeof error === "object" && "status" in error
    ? error.status
    : undefined;
}
export function isVersionConflict(error: unknown) {
  return errorStatus(error) === 409 || errorStatus(error) === 412;
}

export default function useWebhookResource(
  registry: GithubRegistry,
  initial?: GithubWebhook,
) {
  const [resource, setResource] = useState(initial);
  const [getResource, result] = useLazyGetGithubWebhookQuery();
  const dispatch = useAppDispatch();
  return {
    resource,
    reloadResult: result,
    reload: async () => {
      if (!resource) return;
      try {
        // A lazy query without preferCacheValue always asks the server for the current version.
        const latest = await getResource({
          registry,
          id: resource.id,
        }).unwrap();
        setResource(latest);
        return latest;
      } catch (error) {
        if (errorStatus(error) === 404) {
          dispatch(
            githubWebhooksApi.util.invalidateTags([
              { type: "GithubWebhook", id: registry },
            ]),
          );
        }
      }
    },
  };
}
