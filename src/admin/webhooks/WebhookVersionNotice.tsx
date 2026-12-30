import { Button } from "@patternfly/react-core";
import { errorStatus, isVersionConflict } from "./useWebhookResource";

export default function WebhookVersionNotice({
  error,
  onReload,
  isLoading,
}: {
  error?: unknown;
  onReload: () => void;
  isLoading: boolean;
}) {
  if (errorStatus(error) === 404) {
    return (
      <p className="pf-v6-u-mb-md">
        This webhook no longer exists. Close this dialog to return to the
        refreshed list.
      </p>
    );
  }
  if (!isVersionConflict(error)) return null;
  return (
    <div className="pf-v6-u-mb-md">
      <p>
        The webhook has changed or its version is no longer valid. Reloading
        discards all unsaved changes, including the secret. Review the latest
        version before submitting again.
      </p>
      <Button variant="link" isInline onClick={onReload} isDisabled={isLoading}>
        Reload latest version
      </Button>
    </div>
  );
}
