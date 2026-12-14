import { api } from "api";
import { createListSearch, type AdminListParams } from "admin/events/list";
import type {
  CreateEventPermission,
  EventPermission,
  EventPermissionsResponse,
} from "./types";

const path = "/event_permissions";
const tags = [{ type: "EventPermission", id: "LIST" }] as const;

export const eventPermissionsApi = api
  .enhanceEndpoints({ addTagTypes: ["EventPermission"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      listEventPermissions: builder.query<
        EventPermissionsResponse,
        AdminListParams
      >({
        query: (params) => `${path}${createListSearch(params, "remoteci_id")}`,
        providesTags: tags,
      }),
      createEventPermission: builder.mutation<
        EventPermission,
        CreateEventPermission
      >({
        query: (body) => ({ url: path, method: "POST", body }),
        transformResponse: (response: { event_permission: EventPermission }) =>
          response.event_permission,
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
      updateEventPermission: builder.mutation<
        EventPermission,
        { id: string; event: string }
      >({
        query: ({ id, event }) => ({
          url: `${path}/${id}`,
          method: "PUT",
          body: { event },
        }),
        transformResponse: (response: { event_permission: EventPermission }) =>
          response.event_permission,
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
      deleteEventPermission: builder.mutation<null, string>({
        query: (id) => ({ url: `${path}/${id}`, method: "DELETE" }),
        invalidatesTags: (_result, error) => (error ? [] : tags),
      }),
    }),
  });

export const {
  useListEventPermissionsQuery,
  useCreateEventPermissionMutation,
  useUpdateEventPermissionMutation,
  useDeleteEventPermissionMutation,
} = eventPermissionsApi;
