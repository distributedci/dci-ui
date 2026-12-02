import {
  Button,
  DatePicker,
  FormGroup,
  FormHelperText,
  HelperText,
  HelperTextItem,
  SearchInput,
} from "@patternfly/react-core";
import { validateScanFilters } from "./scanFilters";
import type { ScanFilters } from "./types";

interface ScansToolbarProps {
  filters: ScanFilters;
  onChange: (changes: Partial<ScanFilters>, replace?: boolean) => void;
  onClear: () => void;
}

function FilterError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <FormHelperText>
      <HelperText>
        <HelperTextItem id={id} variant="error" aria-live="polite">
          {message}
        </HelperTextItem>
      </HelperText>
    </FormHelperText>
  );
}

export default function ScansToolbar({
  filters,
  onChange,
  onClear,
}: ScansToolbarProps) {
  const errors = validateScanFilters(filters);
  return (
    <div
      className="certifications-filters"
      role="search"
      aria-label="Filter vulnerability scans"
    >
      <FormGroup label="Search" fieldId="scan-search">
        <SearchInput
          id="scan-search"
          aria-label="Search by ID or file name"
          placeholder="Search by ID or file name..."
          value={filters.search}
          onChange={(_, search) => onChange({ search, offset: 0 }, true)}
          onClear={() => onChange({ search: "", offset: 0 }, true)}
          aria-invalid={Boolean(errors.search)}
          aria-describedby={errors.search ? "scan-search-error" : undefined}
        />
        <FilterError id="scan-search-error" message={errors.search} />
      </FormGroup>
      <FormGroup label="Created from (UTC)" fieldId="scan-created-from">
        <DatePicker
          id="scan-created-from"
          aria-label="Created from"
          buttonAriaLabel="Choose start date"
          placeholder="YYYY-MM-DD"
          value={filters.createdFrom}
          appendTo={() => document.body}
          onChange={(_, createdFrom) => onChange({ createdFrom, offset: 0 })}
          invalidFormatText="Enter a valid date in YYYY-MM-DD format."
          aria-invalid={Boolean(errors.createdFrom)}
          aria-describedby={
            errors.createdFrom ? "scan-created-from-error" : undefined
          }
        />
        <FilterError
          id="scan-created-from-error"
          message={errors.createdFrom}
        />
      </FormGroup>
      <FormGroup label="Created to (UTC)" fieldId="scan-created-to">
        <DatePicker
          id="scan-created-to"
          aria-label="Created to"
          buttonAriaLabel="Choose end date"
          placeholder="YYYY-MM-DD"
          value={filters.createdTo}
          appendTo={() => document.body}
          onChange={(_, createdTo) => onChange({ createdTo, offset: 0 })}
          invalidFormatText="Enter a valid date in YYYY-MM-DD format."
          aria-invalid={Boolean(errors.createdTo)}
          aria-describedby={
            errors.createdTo ? "scan-created-to-error" : undefined
          }
        />
        <FilterError id="scan-created-to-error" message={errors.createdTo} />
      </FormGroup>
      <div className="certifications-clear">
        <Button
          variant="link"
          onClick={onClear}
          isDisabled={
            !filters.search && !filters.createdFrom && !filters.createdTo
          }
        >
          Clear filters
        </Button>
      </div>
    </div>
  );
}
