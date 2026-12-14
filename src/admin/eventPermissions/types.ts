export interface EventPermission {
  id: string;
  remoteci_id: string;
  event: string;
  state: "active" | "inactive" | "archived";
  created_at: string;
  updated_at: string;
}

export interface CreateEventPermission {
  remoteci_id: string;
  event: string;
}

export interface EventPermissionsResponse {
  event_permissions: EventPermission[];
  _meta: { count: number };
}
