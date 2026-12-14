import * as Yup from "yup";
import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Form, FormGroup, TextInput } from "@patternfly/react-core";
import ResourceModal from "admin/events/ResourceModal";
import { repositoryIdSchema } from "admin/events/validation";
import FormErrorMessage from "ui/form/FormErrorMessage";
import SelectFormGroup from "ui/form/SelectFormGroup";
import TextInputFormGroup from "ui/form/TextInputFormGroup";
import {
  useCreateGithubRepositoryMutation,
  useUpdateGithubRepositoryMutation,
} from "./githubWebhooksApi";
import type { GithubRepository } from "./types";

export default function WebhookModal({
  repository,
  onClose,
}: {
  repository?: GithubRepository;
  onClose: () => void;
}) {
  const [create, createResult] = useCreateGithubRepositoryMutation();
  const [update, updateResult] = useUpdateGithubRepositoryMutation();
  const result = repository ? updateResult : createResult;
  const schema = Yup.object({
    repository_id: repository ? Yup.string().defined() : repositoryIdSchema,
    secret: repository
      ? Yup.string().defined()
      : Yup.string().required("Secret is required"),
    state: Yup.mixed<"active" | "inactive">()
      .oneOf(["active", "inactive"])
      .required(),
  });
  const methods = useForm<Yup.InferType<typeof schema>>({
    resolver: yupResolver(schema),
    defaultValues: {
      repository_id: repository ? String(repository.repository_id) : "",
      secret: "",
      state: repository?.state === "inactive" ? "inactive" : "active",
    },
  });

  return (
    <ResourceModal
      title={repository ? "Edit GitHub webhook" : "Create GitHub webhook"}
      formId="webhook-form"
      submitLabel={repository ? "Save" : "Create"}
      isSaving={result.isLoading}
      error={result.error}
      onClose={onClose}
    >
      <FormProvider {...methods}>
        <Form
          id="webhook-form"
          noValidate
          onSubmit={methods.handleSubmit(async (values) => {
            if (result.isLoading) return;
            try {
              if (repository) {
                await update({
                  id: repository.id,
                  values: {
                    state: values.state,
                    ...(values.secret === "" ? {} : { secret: values.secret }),
                  },
                }).unwrap();
              } else {
                await create({
                  repository_id: Number(values.repository_id),
                  secret: values.secret,
                  state: values.state,
                }).unwrap();
              }
              onClose();
            } catch {
              // Keep the entered values available while displaying the API error.
            }
          })}
        >
          <fieldset
            className="pf-v6-c-form"
            disabled={result.isLoading}
            style={{ border: 0, padding: 0 }}
          >
            {repository ? (
              <FormGroup
                label="GitHub repository ID"
                fieldId="webhook-repository-id"
              >
                <TextInput
                  id="webhook-repository-id"
                  readOnly
                  value={
                    Number.isSafeInteger(repository.repository_id)
                      ? String(repository.repository_id)
                      : "Outside supported integer range"
                  }
                />
              </FormGroup>
            ) : (
              <TextInputFormGroup
                id="webhook-repository-id"
                name="repository_id"
                label="GitHub repository ID"
                isRequired
              />
            )}
            <FormGroup
              label={repository ? "New secret" : "Secret"}
              fieldId="webhook-secret"
              isRequired={!repository}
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
              {repository && (
                <small>Leave blank to keep the current secret.</small>
              )}
              <FormErrorMessage error={methods.formState.errors.secret} />
            </FormGroup>
            <SelectFormGroup
              id="webhook-state"
              name="state"
              label="Status"
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          </fieldset>
        </Form>
      </FormProvider>
    </ResourceModal>
  );
}
