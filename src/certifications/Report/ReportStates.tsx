import { Button, Spinner } from "@patternfly/react-core";
import { DateTime } from "luxon";
import { EmptyState } from "ui";
import { formatDate } from "services/date";
import { isRecord } from "../reportDocuments";

export function ReportLoading({ label }: { label: string }) {
  return (
    <div className="certifications-loading" role="status" aria-label={label}>
      <Spinner size="lg" aria-label={label} />
    </div>
  );
}

export function ReportError({
  error,
  resource,
  onRetry,
}: {
  error: unknown;
  resource: string;
  onRetry: () => void;
}) {
  const status = isRecord(error) ? error.status : undefined;
  const denied = status === 401 || status === 403;
  const missing = status === 404;
  return (
    <EmptyState
      title={
        denied
          ? "Access denied"
          : missing
            ? `${resource} not found`
            : `Unable to load ${resource.toLowerCase()}`
      }
      info={
        denied
          ? "Your current team does not have access to this resource."
          : missing
            ? "This resource is unavailable or has been archived."
            : "Please try again."
      }
      action={<Button onClick={onRetry}>Retry</Button>}
    />
  );
}

export function UnsupportedReport() {
  return (
    <EmptyState
      title="Unsupported report format"
      info="This document does not contain the expected analysis data."
    />
  );
}

export function ReportTimestamp({ value }: { value: unknown }) {
  if (
    typeof value !== "string" ||
    !DateTime.fromISO(value, { zone: "utc" }).isValid
  ) {
    return <>—</>;
  }
  return (
    <time dateTime={value} title={`${value} (UTC)`}>
      {formatDate(value)} (UTC)
    </time>
  );
}
