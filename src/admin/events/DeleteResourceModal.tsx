import { Form } from "@patternfly/react-core";
import ResourceModal from "./ResourceModal";

export default function DeleteResourceModal({
  name,
  isSaving,
  error,
  onDelete,
  onClose,
}: {
  name: string;
  isSaving: boolean;
  error?: unknown;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
}) {
  return (
    <ResourceModal
      title={`Delete ${name}`}
      formId="delete-event-resource"
      submitLabel="Delete"
      isDanger
      isSaving={isSaving}
      error={error}
      onClose={onClose}
    >
      <Form
        id="delete-event-resource"
        onSubmit={async (event) => {
          event.preventDefault();
          if (isSaving) return;
          try {
            await onDelete();
            onClose();
          } catch {
            // RTK Query exposes the error to the modal and the global alerts.
          }
        }}
      >
        <p>Are you sure you want to delete {name}?</p>
      </Form>
    </ResourceModal>
  );
}
