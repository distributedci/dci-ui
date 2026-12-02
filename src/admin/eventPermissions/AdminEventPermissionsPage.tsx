import { useState } from "react";
import {
  Button,
  Content,
  Form,
  FormGroup,
  PageSection,
} from "@patternfly/react-core";
import { Table, Thead, Tbody, Tr, Th, Td } from "@patternfly/react-table";
import { Breadcrumb, CopyButton, StateLabel, ConfirmDeleteModal } from "ui";
import { fromNow } from "services/date";
import AdminResourceList from "admin/shared/AdminResourceList";
import RemoteciInput from "admin/eventPermissions/RemoteciInput";
import { useAdminListParams } from "services/adminList";
import { remoteciIdSchema } from "admin/eventPermissions/validation";
import FormErrorMessage from "ui/form/FormErrorMessage";
import {
  useDeleteEventPermissionMutation,
  useListEventPermissionsQuery,
} from "./eventPermissionsApi";
import EventPermissionModal from "./EventPermissionModal";
import type { EventPermission } from "./types";

function RemoteciFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const invalid = draft !== "" && !remoteciIdSchema.isValidSync(draft);
  return (
    <Form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) onChange(draft);
      }}
    >
      <FormGroup label="Remoteci" fieldId="remoteci-filter">
        <RemoteciInput
          id="remoteci-filter"
          value={draft}
          onChange={setDraft}
          hasError={invalid}
        />
        <FormErrorMessage
          error={
            invalid
              ? { type: "validate", message: "Enter a valid remoteci UUID" }
              : undefined
          }
        />
      </FormGroup>
      <div>
        <Button type="submit" isDisabled={invalid}>
          Apply filter
        </Button>{" "}
        <Button
          variant="link"
          onClick={() => {
            setDraft("");
            onChange("");
          }}
        >
          Clear filter
        </Button>
      </div>
    </Form>
  );
}

export default function AdminEventPermissionsPage() {
  const list = useAdminListParams(["remoteci_id"]);
  const query = useListEventPermissionsQuery(list.params);
  const [editing, setEditing] = useState<EventPermission | undefined | null>(
    null,
  );
  const [deleting, setDeleting] = useState<EventPermission | null>(null);
  const [deletePermission, deleteResult] = useDeleteEventPermissionMutation();

  return (
    <PageSection>
      <Breadcrumb
        links={[
          { to: "/admin", title: "Admin" },
          { title: "Event permissions" },
        ]}
      />
      <Content component="h1">Event permissions</Content>
      <Button className="pf-v6-u-mb-md" onClick={() => setEditing(undefined)}>
        Create event permission
      </Button>
      <AdminResourceList
        list={list}
        count={query.currentData?._meta.count}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        isError={query.isError}
        onRetry={query.refetch}
        resourceName="event permissions"
        filter={
          <RemoteciFilter
            key={list.params.filters.remoteci_id}
            value={list.params.filters.remoteci_id ?? ""}
            onChange={(remoteci_id) => list.setFilters({ remoteci_id })}
          />
        }
      >
        <Table aria-label="Event permissions">
          <Thead>
            <Tr>
              <Th>ID</Th>
              <Th>Remoteci</Th>
              <Th>Event pattern</Th>
              <Th>Status</Th>
              <Th>Created</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {query.currentData?.event_permissions.map((permission) => (
              <Tr key={permission.id}>
                <Td dataLabel="ID">
                  <CopyButton
                    text={permission.id}
                    aria-label={`Copy ID ${permission.id}`}
                  />{" "}
                  {permission.id}
                </Td>
                <Td dataLabel="Remoteci">
                  <CopyButton
                    text={permission.remoteci_id}
                    aria-label={`Copy remoteci ID ${permission.remoteci_id}`}
                  />{" "}
                  {permission.remoteci_id}
                </Td>
                <Td dataLabel="Event pattern">
                  <code>{permission.event}</code>
                </Td>
                <Td dataLabel="Status">
                  <StateLabel state={permission.state} />
                </Td>
                <Td dataLabel="Created">
                  <time
                    dateTime={permission.created_at}
                    title={permission.created_at}
                  >
                    {fromNow(permission.created_at)}
                  </time>
                </Td>
                <Td dataLabel="Actions">
                  <Button
                    variant="secondary"
                    className="pf-v6-u-mr-sm"
                    onClick={() => setEditing(permission)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    isDanger
                    onClick={() => {
                      deleteResult.reset();
                      setDeleting(permission);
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
        <EventPermissionModal
          permission={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDeleteModal
          isOpen
          title={`Delete event permission ${deleting.event}`}
          message={`Are you sure you want to delete event permission ${deleting.event}?`}
          okButton="Delete"
          cancelButton="Cancel"
          isSaving={deleteResult.isLoading}
          error={deleteResult.error}
          onOk={() => deletePermission(deleting.id).unwrap()}
          onClose={() => setDeleting(null)}
        />
      )}
    </PageSection>
  );
}
