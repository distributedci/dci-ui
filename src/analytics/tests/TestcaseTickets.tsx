import { Label } from "@patternfly/react-core";
import {
  BugIcon,
  ClusterIcon,
  ExternalLinkAltIcon,
  RobotIcon,
} from "@patternfly/react-icons";

export function getTicketUrl(ticket: string) {
  return `https://redhat.atlassian.net/browse/${ticket}`;
}

// same convention as the ticket display of the per job test case page
const defectTypes: Record<
  string,
  { icon: React.ReactNode; color: "red" | "orange" | "blue"; label: string }
> = {
  product: { icon: <BugIcon />, color: "red", label: "Product defect" },
  environment: {
    icon: <ClusterIcon />,
    color: "orange",
    label: "Environment issue",
  },
  automation: { icon: <RobotIcon />, color: "blue", label: "Automation issue" },
};

function getDefectType(defectType: string | undefined) {
  if (defectType === undefined) {
    return undefined;
  }
  return defectTypes[defectType];
}

/**
 * Display the tickets of a test case as labels linking to the Jira ticket,
 * colored and iconed by the defect-type property like the per job test case
 * page. A test case without ticket but with a defect type displays the
 * defect type.
 */
export function TestcaseTickets({
  tickets,
  defectTypes = [],
}: {
  tickets: string[];
  defectTypes?: string[];
}) {
  if (tickets.length === 0 && defectTypes.length === 0) {
    return null;
  }
  const defectType = defectTypes[0];
  const knownDefectType = getDefectType(defectType);
  return (
    <span className="flex" style={{ gap: "4px" }}>
      {tickets.map((ticket) => (
        <a
          key={ticket}
          href={getTicketUrl(ticket)}
          target="_blank"
          rel="noreferrer"
          title={
            knownDefectType !== undefined
              ? `${knownDefectType.label} - ${ticket}`
              : ticket
          }
        >
          <Label
            isCompact
            icon={knownDefectType?.icon ?? <ExternalLinkAltIcon />}
            color={knownDefectType?.color ?? "grey"}
          >
            {ticket}
          </Label>
        </a>
      ))}
      {tickets.length === 0 && defectType !== undefined && (
        <span title={knownDefectType?.label ?? defectType}>
          <Label
            isCompact
            icon={knownDefectType?.icon}
            color={knownDefectType?.color ?? "grey"}
          >
            {defectType}
          </Label>
        </span>
      )}
    </span>
  );
}
