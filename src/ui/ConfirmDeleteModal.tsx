import {
  Alert,
  Button,
  Content,
  ContentVariants,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
} from "@patternfly/react-core";
import { useRef } from "react";
import { getAlertFromBaseQueryError } from "services/errorHelpers";
import useModal from "hooks/useModal";
import { t_global_color_status_danger_default } from "@patternfly/react-tokens";

type ConfirmDeleteModalProps = {
  onOk: () => void | Promise<unknown>;
  children?: (open: () => void) => React.ReactNode;
  isOpen?: boolean;
  onClose?: () => void;
  isSaving?: boolean;
  isSubmitDisabled?: boolean;
  error?: unknown;
  errorDetail?: React.ReactNode;
  title?: string;
  message?: string;
  okButton?: string;
  cancelButton?: string;
};

export default function ConfirmDeleteModal({
  title = "Are you sure?",
  message = "",
  okButton = "Yes",
  cancelButton = "No",
  onOk,
  children,
  isOpen: controlledIsOpen,
  onClose,
  isSaving = false,
  isSubmitDisabled = false,
  error,
  errorDetail,
}: ConfirmDeleteModalProps) {
  const { isOpen, show, hide } = useModal(false);
  const submitting = useRef(false);
  const controlled = controlledIsOpen !== undefined;
  const close = controlled ? onClose : hide;
  return (
    <>
      <Modal
        id="confirm-delete-modal"
        aria-label={title}
        isOpen={controlledIsOpen ?? isOpen}
        onClose={isSaving ? undefined : close}
        variant={ModalVariant.small}
      >
        <ModalHeader>
          <Content
            component={ContentVariants.h2}
            style={{ color: t_global_color_status_danger_default.var }}
          >
            {title}
          </Content>
        </ModalHeader>
        <ModalBody>
          {!!error && (
            <Alert
              isInline
              variant="danger"
              title={getAlertFromBaseQueryError(error).message}
              className="pf-v6-u-mb-md"
            />
          )}
          {errorDetail}
          <span style={{ color: t_global_color_status_danger_default.var }}>
            {message}
          </span>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={close} isDisabled={isSaving}>
            {cancelButton}
          </Button>
          <Button
            variant="danger"
            isDisabled={isSaving || isSubmitDisabled}
            isLoading={isSaving}
            onClick={async () => {
              if (isSaving || isSubmitDisabled || submitting.current) return;
              if (!controlled) {
                hide();
                onOk();
                return;
              }
              submitting.current = true;
              try {
                await onOk();
                onClose?.();
              } catch {
                // Controlled callers supply the API error and keep the dialog open.
              } finally {
                submitting.current = false;
              }
            }}
          >
            {okButton}
          </Button>
        </ModalFooter>
      </Modal>
      {children?.(show)}
    </>
  );
}
