import { useState } from "react";
import { useSearchParams } from "react-router";
import {
  Button,
  Content,
  Form,
  FormGroup,
  PageSection,
  Tab,
  Tabs,
  TextInput,
} from "@patternfly/react-core";
import { Table, Thead, Tbody, Tr, Th, Td } from "@patternfly/react-table";
import { baseUrl } from "api";
import { Breadcrumb, CopyButton, StateLabel } from "ui";
import { fromNow } from "services/date";
import AdminResourceList from "admin/shared/AdminResourceList";
import { useAdminListParams, type AdminFilters } from "services/adminList";
import { useListGithubWebhooksQuery } from "./githubWebhooksApi";
import WebhookModal from "./WebhookModal";
import DeleteWebhookModal from "./DeleteWebhookModal";
import type { GithubRegistry, GithubWebhook } from "./types";

const webhookUrl = `${baseUrl.replace(/\/$/, "")}/api/v1/github/webhooks`;

function WebhookFilter({
  registry,
  filters,
  onChange,
}: {
  registry: GithubRegistry;
  filters: AdminFilters;
  onChange: (filters: AdminFilters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        onChange(draft);
      }}
    >
      {registry === "repositories" && (
        <FormGroup label="Owner" fieldId="owner-filter">
          <TextInput
            id="owner-filter"
            value={draft.organization_name ?? ""}
            onChange={(_, value) =>
              setDraft({ ...draft, organization_name: value })
            }
          />
        </FormGroup>
      )}
      <FormGroup
        label={
          registry === "repositories" ? "Repository name" : "Organization name"
        }
        fieldId="name-filter"
      >
        <TextInput
          id="name-filter"
          value={draft.name ?? ""}
          onChange={(_, name) => setDraft({ ...draft, name })}
        />
      </FormGroup>
      <div>
        <Button type="submit">Apply filter</Button>{" "}
        <Button
          variant="link"
          onClick={() => {
            setDraft({});
            onChange({});
          }}
        >
          Clear filter
        </Button>
      </div>
    </Form>
  );
}

function WebhookRegistry({ registry }: { registry: GithubRegistry }) {
  const list = useAdminListParams(
    registry === "repositories" ? ["organization_name", "name"] : ["name"],
  );
  const query = useListGithubWebhooksQuery({ registry, params: list.params });
  const [editing, setEditing] = useState<GithubWebhook | undefined | null>(
    null,
  );
  const [deleting, setDeleting] = useState<GithubWebhook | null>(null);
  const resourceName =
    registry === "repositories"
      ? "GitHub webhooks"
      : "GitHub organization webhooks";
  return (
    <>
      <Button
        className="pf-v6-u-mt-md pf-v6-u-mb-md"
        onClick={() => setEditing(undefined)}
      >
        {registry === "repositories"
          ? "Create GitHub webhook"
          : "Create GitHub organization webhook"}
      </Button>
      <AdminResourceList
        list={list}
        count={query.currentData?._meta.count}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        isError={query.isError}
        onRetry={query.refetch}
        resourceName={resourceName}
        filter={
          <WebhookFilter
            key={JSON.stringify(list.params.filters)}
            registry={registry}
            filters={list.params.filters}
            onChange={list.setFilters}
          />
        }
      >
        <Table aria-label={resourceName}>
          <Thead>
            <Tr>
              <Th>DCI ID</Th>
              {registry === "repositories" && <Th>Owner</Th>}
              <Th>
                {registry === "repositories"
                  ? "Repository name"
                  : "Organization name"}
              </Th>
              <Th>Status</Th>
              <Th>Created</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {query.currentData?.webhooks.map((webhook) => (
              <Tr key={webhook.id}>
                <Td dataLabel="DCI ID">
                  <CopyButton
                    text={webhook.id}
                    aria-label={`Copy ID ${webhook.id}`}
                  />{" "}
                  {webhook.id}
                </Td>
                {registry === "repositories" && (
                  <Td dataLabel="Owner">
                    {"organization_name" in webhook
                      ? webhook.organization_name
                      : ""}
                  </Td>
                )}
                <Td
                  dataLabel={
                    registry === "repositories"
                      ? "Repository name"
                      : "Organization name"
                  }
                >
                  {webhook.name}
                </Td>
                <Td dataLabel="Status">
                  <StateLabel state={webhook.state} />
                </Td>
                <Td dataLabel="Created">
                  <time
                    dateTime={webhook.created_at}
                    title={webhook.created_at}
                  >
                    {fromNow(webhook.created_at)}
                  </time>
                </Td>
                <Td dataLabel="Actions">
                  <Button
                    variant="secondary"
                    className="pf-v6-u-mr-sm"
                    onClick={() => setEditing(webhook)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    isDanger
                    onClick={() => setDeleting(webhook)}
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
        <WebhookModal
          registry={registry}
          webhook={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteWebhookModal
          registry={registry}
          webhook={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

export default function AdminWebhooksPage() {
  const [search, setSearch] = useSearchParams();
  const registry: GithubRegistry =
    search.get("tab") === "organizations" ? "organizations" : "repositories";
  return (
    <PageSection>
      <Breadcrumb
        links={[{ to: "/admin", title: "Admin" }, { title: "GitHub webhooks" }]}
      />
      <Content component="h1">GitHub webhooks</Content>
      <Content component="p">
        Configure a webhook in your GitHub repository or organization using this
        payload URL, application/json as the content type, and the same secret
        entered here. Enter names exactly as GitHub sends them, including case.
      </Content>
      <div className="pf-v6-u-mb-md">
        <code>{webhookUrl}</code>{" "}
        <CopyButton text={webhookUrl} aria-label="Copy webhook URL" />
      </div>
      <Tabs
        activeKey={registry}
        onSelect={(_, key) => {
          const next = new URLSearchParams();
          if (key === "organizations") next.set("tab", "organizations");
          if (search.has("limit")) next.set("limit", search.get("limit")!);
          next.set("offset", "0");
          setSearch(next);
        }}
      >
        <Tab eventKey="repositories" title="Repositories">
          {registry === "repositories" && (
            <WebhookRegistry key="repositories" registry="repositories" />
          )}
        </Tab>
        <Tab eventKey="organizations" title="Organizations">
          {registry === "organizations" && (
            <WebhookRegistry key="organizations" registry="organizations" />
          )}
        </Tab>
      </Tabs>
    </PageSection>
  );
}
