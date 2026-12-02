import * as Yup from "yup";
import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Form, FormGroup, TextInput } from "@patternfly/react-core";
import ResourceModal from "admin/shared/ResourceModal";
import RemoteciInput from "admin/eventPermissions/RemoteciInput";
import {
  eventPatternSchema,
  remoteciIdSchema,
} from "admin/eventPermissions/validation";
import FormErrorMessage from "ui/form/FormErrorMessage";
import TextInputFormGroup from "ui/form/TextInputFormGroup";
import {
  useCreateEventPermissionMutation,
  useUpdateEventPermissionMutation,
} from "./eventPermissionsApi";
import type { EventPermission } from "./types";

const schema = Yup.object({
  remoteci_id: remoteciIdSchema,
  event: eventPatternSchema,
});

export default function EventPermissionModal({
  permission,
  onClose,
}: {
  permission?: EventPermission;
  onClose: () => void;
}) {
  const [create, createResult] = useCreateEventPermissionMutation();
  const [update, updateResult] = useUpdateEventPermissionMutation();
  const result = permission ? updateResult : createResult;
  const methods = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      remoteci_id: permission?.remoteci_id ?? "",
      event: permission?.event ?? "",
    },
  });
  const remoteciId = methods.watch("remoteci_id");
  const remoteciError = methods.formState.errors.remoteci_id;

  return (
    <ResourceModal
      title={permission ? "Edit event permission" : "Create event permission"}
      formId="event-permission-form"
      submitLabel={permission ? "Save" : "Create"}
      isSaving={result.isLoading}
      error={result.error}
      onClose={onClose}
    >
      <FormProvider {...methods}>
        <Form
          id="event-permission-form"
          noValidate
          onSubmit={methods.handleSubmit(async (values) => {
            if (result.isLoading) return;
            try {
              if (permission) {
                await update({
                  id: permission.id,
                  event: values.event,
                }).unwrap();
              } else {
                await create(values).unwrap();
              }
              onClose();
            } catch {
              // Keep the entered values available while displaying the API error.
            }
          })}
        >
          <fieldset
            className="pf-v6-c-form form-fieldset"
            disabled={result.isLoading}
          >
            <FormGroup
              label="Remoteci"
              fieldId="permission-remoteci"
              isRequired
            >
              {permission ? (
                <TextInput
                  id="permission-remoteci"
                  value={permission.remoteci_id}
                  readOnly
                />
              ) : (
                <RemoteciInput
                  id="permission-remoteci"
                  value={remoteciId}
                  hasError={!!remoteciError}
                  onChange={(value) =>
                    methods.setValue("remoteci_id", value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
              )}
              <FormErrorMessage error={remoteciError} />
            </FormGroup>
            <TextInputFormGroup
              id="permission-event"
              name="event"
              label="Event pattern"
              placeholder="github.distributedci.dci-ui.#"
              isRequired
            />
            <small>
              Use * for one dot-separated word and # for zero or more words. For
              example, github.distributedci.dci-ui.# allows all events for that
              repository. For components, use dci.topic.RHEL-8.0.component.* or
              dci.topic.#.component.created.
            </small>
          </fieldset>
        </Form>
      </FormProvider>
    </ResourceModal>
  );
}
