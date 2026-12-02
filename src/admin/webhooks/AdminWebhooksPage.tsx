import { useState } from "react";
import {
  Button,
  Content,
  Form,
  FormGroup,
  InputGroup,
  InputGroupItem,
  PageSection,
  TextInput,
} from "@patternfly/react-core";
import { Table, Thead, Tbody, Tr, Th, Td } from "@patternfly/react-table";
import { baseUrl } from "api";
import { Breadcrumb, CopyButton, StateLabel } from "ui";
import { fromNow } from "services/date";
import AdminResourceList from "admin/events/AdminResourceList";
import DeleteResourceModal from "admin/events/DeleteResourceModal";
import { useAdminListParams } from "admin/events/list";
import { isValidRepositoryId } from "admin/events/validation";
import FormErrorMessage from "ui/form/FormErrorMessage";
import {
  useDeleteGithubRepositoryMutation,
  useListGithubRepositoriesQuery,
} from "./githubWebhooksApi";
import WebhookModal from "./WebhookModal";
import type { GithubRepository } from "./types";

function RepositoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const invalid = draft !== "" && !isValidRepositoryId(draft);
  return (
    <Form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) onChange(draft);
      }}
    >
      <FormGroup label="GitHub repository ID" fieldId="repository-filter">
        <InputGroup>
          <InputGroupItem>
            <TextInput
              id="repository-filter"
              value={draft}
              validated={invalid ? "error" : "default"}
              onChange={(_, next) => setDraft(next)}
            />
          </InputGroupItem>
          <InputGroupItem>
            <Button type="submit" isDisabled={invalid}>
              Apply filter
            </Button>
          </InputGroupItem>
          <InputGroupItem>
            <Button
              variant="link"
              onClick={() => {
                setDraft("");
                onChange("");
              }}
            >
              Clear filter
            </Button>
          </InputGroupItem>
        </InputGroup>
        <FormErrorMessage
          error={
            invalid
              ? {
                  type: "validate",
                  message:
                    "Enter a positive whole number no greater than 9007199254740991",
                }
              : undefined
          }
        />
      </FormGroup>
    </Form>
  );
}

export default function AdminWebhooksPage() {
  const list = useAdminListParams("repository_id");
  const query = useListGithubRepositoriesQuery(list.params);
  const [editing, setEditing] = useState<GithubRepository | undefined | null>(
    null,
  );
  const [deleting, setDeleting] = useState<GithubRepository | null>(null);
  const [deleteRepository, deleteResult] = useDeleteGithubRepositoryMutation();
  const webhookUrl = `${baseUrl.replace(/\/$/, "")}/api/v1/github/webhooks`;

  return (
    <PageSection>
      <Breadcrumb
        links={[{ to: "/admin", title: "Admin" }, { title: "GitHub webhooks" }]}
      />
      <Content component="h1">GitHub webhooks</Content>
      <Content component="p">
        Configure a webhook in your GitHub repository using this payload URL,
        application/json as the content type, and the same secret entered here.
      </Content>
      <div className="pf-v6-u-mb-md">
        <code>{webhookUrl}</code>{" "}
        <CopyButton text={webhookUrl} aria-label="Copy webhook URL" />
      </div>
      <Button className="pf-v6-u-mb-md" onClick={() => setEditing(undefined)}>
        Create GitHub webhook
      </Button>
      <AdminResourceList
        list={list}
        count={query.currentData?._meta.count}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        isError={query.isError}
        onRetry={query.refetch}
        resourceName="GitHub webhooks"
        filter={
          <RepositoryFilter
            key={list.params.filter}
            value={list.params.filter}
            onChange={list.setFilter}
          />
        }
      >
        <Table aria-label="GitHub webhooks">
          <Thead>
            <Tr>
              <Th>DCI ID</Th>
              <Th>GitHub repository ID</Th>
              <Th>Status</Th>
              <Th>Created</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {query.currentData?.github_repositories.map((repository) => (
              <Tr key={repository.id}>
                <Td dataLabel="DCI ID">
                  <CopyButton
                    text={repository.id}
                    aria-label={`Copy ID ${repository.id}`}
                  />{" "}
                  {repository.id}
                </Td>
                <Td dataLabel="GitHub repository ID">
                  {Number.isSafeInteger(repository.repository_id)
                    ? repository.repository_id
                    : "Outside supported integer range"}
                </Td>
                <Td dataLabel="Status">
                  <StateLabel state={repository.state} />
                </Td>
                <Td dataLabel="Created">
                  <time
                    dateTime={repository.created_at}
                    title={repository.created_at}
                  >
                    {fromNow(repository.created_at)}
                  </time>
                </Td>
                <Td dataLabel="Actions">
                  <Button
                    variant="secondary"
                    className="pf-v6-u-mr-sm"
                    onClick={() => setEditing(repository)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    isDanger
                    onClick={() => {
                      deleteResult.reset();
                      setDeleting(repository);
                    }}
                  >
                    Delete
                  </Button>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </AdminResourceList>
      {editing !== null && (
        <WebhookModal repository={editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <DeleteResourceModal
          name={`GitHub webhook ${deleting.id}`}
          isSaving={deleteResult.isLoading}
          error={deleteResult.error}
          onDelete={() => deleteRepository(deleting.id).unwrap()}
          onClose={() => setDeleting(null)}
        />
      )}
    </PageSection>
  );
}
