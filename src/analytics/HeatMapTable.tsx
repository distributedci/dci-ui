import { Link, useSearchParams } from "react-router";
import {
  createJobStatsLink,
  viridisFixedColor,
  type HeatMapLabel,
  type HeatMapMatrix,
} from "./heatMap";

function useJobStatsLink(labelsY: HeatMapLabel[], labelsX: HeatMapLabel[]) {
  const [searchParams] = useSearchParams();
  return (rowIdx: number, colIdx: number) =>
    createJobStatsLink(labelsY[rowIdx], labelsX[colIdx], searchParams);
}

export default function HeatMapTable({
  labelsY,
  labelsX,
  matrix,
  maxValue,
  linkLabelsY = false,
}: HeatMapMatrix & { linkLabelsY?: boolean }) {
  const CELL_SIZE = 42;
  const LAST_COLUMN = labelsX.length + 2;
  const LAST_ROW = labelsY.length + 2;
  const jobStatsLink = useJobStatsLink(labelsY, labelsX);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `min-content repeat(${labelsX.length}, ${CELL_SIZE}px)`,
        gridTemplateRows: `auto repeat(${labelsY.length}, ${CELL_SIZE}px)`,
        overflow: "auto",
        fontSize: "14px",
      }}
    >
      <div
        style={{
          width: "auto",
          gridArea: "1 / 1 / 2 / 2",
        }}
      />

      <div
        style={{
          display: "flex",
          overflow: "hidden",
          gridArea: `1 / 2 / 2 / ${LAST_COLUMN}`,
        }}
      >
        {labelsX.map((component) => (
          <div
            key={component.id}
            title={component.display_name}
            style={{
              width: `${CELL_SIZE}px`,
              display: "flex",
              alignItems: "center",
              padding: "1em 0",
              transform: "rotate(180deg)",
              writingMode: "vertical-rl",
              textAlign: "center",
            }}
          >
            <Link to={`/components/${component.id}`}>
              {component.display_name}
            </Link>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          gridArea: `2 / 1 / ${LAST_ROW} / 2`,
        }}
      >
        {labelsY.map((label) => (
          <div
            key={label.id}
            title={label.display_name}
            style={{
              height: `${CELL_SIZE}px`,
              display: "flex",
              alignItems: "center",
              justifyContent: "start",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              padding: "0 1em",
            }}
          >
            {linkLabelsY ? (
              <Link to={`/components/${label.id}`}>{label.display_name}</Link>
            ) : (
              label.display_name
            )}
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fit, ${CELL_SIZE}px)`,
          gridAutoRows: `${CELL_SIZE}px`,
          gridArea: `2 / 2 / ${LAST_ROW} / ${LAST_COLUMN}`,
          overflow: "auto",
          backgroundColor: "#f0f0f0",
        }}
      >
        {matrix.map((row, rowIdx) =>
          row.map((value, colIdx) => {
            const bgColor = viridisFixedColor(value, maxValue);
            const cellStyle = {
              width: `${CELL_SIZE}px`,
              height: `${CELL_SIZE}px`,
              textAlign: "center",
              lineHeight: `${CELL_SIZE}px`,
              fontSize: "0.75rem",
              backgroundColor: bgColor,
              color: "white",
            } as const;
            const title = `(${labelsY[rowIdx].display_name}, ${labelsX[colIdx].display_name}): ${value}`;
            const jobStatsUrl = jobStatsLink(rowIdx, colIdx);
            const content = value > 0 ? value : "";
            if (value > 0 && jobStatsUrl) {
              return (
                <Link
                  key={`${rowIdx}-${colIdx}`}
                  to={jobStatsUrl}
                  style={cellStyle}
                  title={title}
                >
                  {content}
                </Link>
              );
            }
            return (
              <div key={`${rowIdx}-${colIdx}`} style={cellStyle} title={title}>
                {content}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
