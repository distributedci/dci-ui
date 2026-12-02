import { ConfirmDeleteModal } from "ui";
import { useDeleteGithubWebhookMutation } from "./githubWebhooksApi";
import useWebhookResource, {
  errorStatus,
  isVersionConflict,
} from "./useWebhookResource";
import WebhookVersionNotice from "./WebhookVersionNotice";
import type { GithubRegistry, GithubWebhook } from "./types";

export default function DeleteWebhookModal({
  registry,
  webhook,
  onClose,
}: {
  registry: GithubRegistry;
  webhook: GithubWebhook;
  onClose: () => void;
}) {
  const { resource, reload, reloadResult } = useWebhookResource(
    registry,
    webhook,
  );
  const current = resource ?? webhook;
  const [remove, result] = useDeleteGithubWebhookMutation();
  const error = reloadResult.error ?? result.error;
  const isSaving = result.isLoading || reloadResult.isFetching;
  return (
    <ConfirmDeleteModal
      isOpen
      onClose={onClose}
      title={`Delete GitHub webhook ${current.name}`}
      message={`Are you sure you want to delete ${current.name}?`}
      okButton="Delete"
      cancelButton="Cancel"
      isSaving={isSaving}
      error={error}
      isSubmitDisabled={
        errorStatus(error) === 404 || isVersionConflict(result.error)
      }
      errorDetail={
        <WebhookVersionNotice
          error={
            errorStatus(reloadResult.error) === 404
              ? reloadResult.error
              : result.error
          }
          isLoading={isSaving}
          onReload={async () => {
            if (await reload()) result.reset();
          }}
        />
      }
      onOk={() =>
        remove({ registry, id: current.id, etag: current.etag }).unwrap()
      }
    />
  );
}
