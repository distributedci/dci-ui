import {
  Alert,
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
} from "@patternfly/react-core";
import { getAlertFromBaseQueryError } from "services/errorHelpers";

export default function ResourceModal({
  title,
  formId,
  isSaving,
  error,
  onClose,
  submitLabel,
  isDanger = false,
  children,
}: {
  title: string;
  formId: string;
  isSaving: boolean;
  error?: unknown;
  onClose: () => void;
  submitLabel: string;
  isDanger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Modal
      aria-label={title}
      variant={ModalVariant.medium}
      isOpen
      onClose={isSaving ? undefined : onClose}
    >
      <ModalHeader title={title} />
      <ModalBody>
        {!!error && (
          <Alert
            isInline
            variant="danger"
            title={getAlertFromBaseQueryError(error).message}
            className="pf-v6-u-mb-md"
          />
        )}
        {children}
      </ModalBody>
      <ModalFooter>
        <Button
          variant={isDanger ? "danger" : "primary"}
          type="submit"
          form={formId}
          isLoading={isSaving}
          isDisabled={isSaving}
        >
          {submitLabel}
        </Button>
        <Button variant="link" onClick={onClose} isDisabled={isSaving}>
          Cancel
        </Button>
      </ModalFooter>
    </Modal>
  );
}
