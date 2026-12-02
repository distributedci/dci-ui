import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Form, FormGroup, TextInput } from "@patternfly/react-core";
import ResourceModal from "admin/shared/ResourceModal";
import FormErrorMessage from "ui/form/FormErrorMessage";
import SelectFormGroup from "ui/form/SelectFormGroup";
import TextInputFormGroup from "ui/form/TextInputFormGroup";
import {
  useCreateGithubWebhookMutation,
  useUpdateGithubWebhookMutation,
} from "./githubWebhooksApi";
import {
  createOrganizationSchema,
  createRepositorySchema,
  editWebhookSchema,
} from "./validation";
import useWebhookResource, {
  errorStatus,
  isVersionConflict,
} from "./useWebhookResource";
import WebhookVersionNotice from "./WebhookVersionNotice";
import type { GithubRegistry, GithubWebhook } from "./types";

function formValues(resource?: GithubWebhook) {
  return {
    name: resource?.name ?? "",
    organization_name:
      resource && "organization_name" in resource
        ? resource.organization_name
        : "",
    secret: "",
    state:
      resource?.state === "inactive"
        ? ("inactive" as const)
        : ("active" as const),
  };
}

export default function WebhookModal({
  registry,
  webhook,
  onClose,
}: {
  registry: GithubRegistry;
  webhook?: GithubWebhook;
  onClose: () => void;
}) {
  const { resource, reload, reloadResult } = useWebhookResource(
    registry,
    webhook,
  );
  const [create, createResult] = useCreateGithubWebhookMutation();
  const [update, updateResult] = useUpdateGithubWebhookMutation();
  const result = resource ? updateResult : createResult;
  const error = reloadResult.error ?? result.error;
  const isSaving = result.isLoading || reloadResult.isFetching;
  const blocked =
    !!resource &&
    (errorStatus(error) === 404 ||
      isVersionConflict(result.error) ||
      resource.state === "archived");
  const schema = resource
    ? editWebhookSchema
    : registry === "repositories"
      ? createRepositorySchema
      : createOrganizationSchema;
  const methods = useForm({
    resolver: yupResolver(schema),
    defaultValues: formValues(resource),
  });
  const reloadLatest = async () => {
    const latest = await reload();
    if (latest) {
      methods.reset(formValues(latest));
      updateResult.reset();
    }
  };
  const title =
    registry === "repositories"
      ? "GitHub webhook"
      : "GitHub organization webhook";

  return (
    <ResourceModal
      title={`${resource ? "Edit" : "Create"} ${title}`}
      formId="webhook-form"
      submitLabel={resource ? "Save" : "Create"}
      isSaving={isSaving}
      isSubmitDisabled={blocked}
      error={error}
      onClose={onClose}
      errorDetail={
        resource && (
          <WebhookVersionNotice
            error={
              reloadResult.error && errorStatus(reloadResult.error) === 404
                ? reloadResult.error
                : result.error
            }
            onReload={reloadLatest}
            isLoading={isSaving}
          />
        )
      }
    >
      <FormProvider {...methods}>
        <Form
          id="webhook-form"
          noValidate
          onSubmit={methods.handleSubmit(async (values) => {
            if (isSaving || blocked) return;
            try {
              if (resource) {
                await update({
                  registry,
                  id: resource.id,
                  etag: resource.etag,
                  values: {
                    ...(values.state !== resource.state
                      ? { state: values.state }
                      : {}),
                    ...(values.secret === "" ? {} : { secret: values.secret }),
                  },
                }).unwrap();
              } else {
                const common = {
                  name: values.name,
                  secret: values.secret,
                  state: values.state,
                };
                await create(
                  registry === "repositories"
                    ? {
                        registry,
                        values: {
                          ...common,
                          organization_name: values.organization_name,
                        },
                      }
                    : { registry, values: common },
                ).unwrap();
              }
              onClose();
            } catch {
              // Keep the draft until the user explicitly reloads or closes the form.
            }
          })}
        >
          <fieldset className="pf-v6-c-form form-fieldset" disabled={isSaving}>
            {registry === "repositories" &&
              (resource ? (
                <FormGroup label="Owner" fieldId="webhook-owner">
                  <TextInput
                    id="webhook-owner"
                    value={formValues(resource).organization_name}
                    readOnly
                  />
                </FormGroup>
              ) : (
                <TextInputFormGroup
                  id="webhook-owner"
                  name="organization_name"
                  label="Owner"
                  isRequired
                />
              ))}
            {resource ? (
              <FormGroup
                label={
                  registry === "repositories"
                    ? "Repository name"
                    : "Organization name"
                }
                fieldId="webhook-name"
              >
                <TextInput id="webhook-name" value={resource.name} readOnly />
              </FormGroup>
            ) : (
              <TextInputFormGroup
                id="webhook-name"
                name="name"
                label={
                  registry === "repositories"
                    ? "Repository name"
                    : "Organization name"
                }
                isRequired
              />
            )}
            <FormGroup
              label={resource ? "New secret" : "Secret"}
              fieldId="webhook-secret"
              isRequired={!resource}
            >
              <TextInput
                id="webhook-secret"
                type="password"
                autoComplete="new-password"
                validated={
                  methods.formState.errors.secret ? "error" : "default"
                }
                {...methods.register("secret")}
              />
              {resource && (
                <small>Leave blank to keep the current secret.</small>
              )}
              <FormErrorMessage error={methods.formState.errors.secret} />
            </FormGroup>
            {resource?.state === "archived" ? (
              <FormGroup label="Status" fieldId="webhook-state">
                <TextInput id="webhook-state" value="Archived" readOnly />
              </FormGroup>
            ) : (
              <SelectFormGroup
                id="webhook-state"
                name="state"
                label="Status"
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            )}
          </fieldset>
        </Form>
      </FormProvider>
    </ResourceModal>
  );
}
