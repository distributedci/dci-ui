import { useState } from "react";
import { FormGroup, Radio, TextInput } from "@patternfly/react-core";
import RemoteciSelect from "remotecis/form/RemoteciSelect";
import type { IRemoteci } from "types";

export default function RemoteciInput({
  id,
  value,
  onChange,
  hasError = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  hasError?: boolean;
}) {
  const [mode, setMode] = useState<"search" | "uuid">(
    value ? "uuid" : "search",
  );
  const [selected, setSelected] = useState<IRemoteci | null>(null);

  return (
    <>
      <FormGroup role="group" aria-label="Remoteci input method" isInline>
        {(["search", "uuid"] as const).map((method) => (
          <Radio
            key={method}
            id={`${id}-${method}`}
            name={`${id}-method`}
            label={method === "search" ? "Search remotecis" : "Enter UUID"}
            isChecked={mode === method}
            onChange={() => {
              setMode(method);
              setSelected(null);
              onChange("");
            }}
          />
        ))}
      </FormGroup>
      {mode === "search" ? (
        <RemoteciSelect
          key={`${id}-${mode}`}
          id={id}
          name={id}
          item={value ? selected : null}
          placeholder="Select a remoteci"
          hasError={hasError}
          onSelect={(item) => {
            setSelected(item);
            onChange(item?.id ?? "");
          }}
        />
      ) : (
        <TextInput
          id={id}
          aria-label="Remoteci UUID"
          placeholder="Enter a remoteci UUID"
          value={value}
          validated={hasError ? "error" : "default"}
          onChange={(_, next) => onChange(next)}
        />
      )}
      <small>If a remoteci is not listed, enter its UUID.</small>
    </>
  );
}
