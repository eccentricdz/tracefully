import { effectiveStatus } from "../../lib/metrics";
import type { FilterState, RunNode } from "../../types";

interface FilterBarProps {
  runs: RunNode[];
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onClear: () => void;
  matchCount: number;
  isActive: boolean;
}

function tally(values: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function Group({
  legend,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  options: [string, number][];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="tv-label float-left mr-2">{legend}</legend>
      {options.map(([value, count]) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected.includes(value)}
          onClick={() => onToggle(value)}
          className="tv-chip"
        >
          {value} <span className="text-ink-muted">{count}</span>
        </button>
      ))}
    </fieldset>
  );
}

export function FilterBar({
  runs,
  filters,
  onChange,
  onClear,
  matchCount,
  isActive,
}: FilterBarProps) {
  const toggle = (key: "runTypes" | "statuses", value: string) =>
    onChange({
      ...filters,
      [key]: filters[key].includes(value)
        ? filters[key].filter((entry) => entry !== value)
        : [...filters[key], value],
    });

  return (
    <div className="tv-filter">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="filter by name"
          aria-label="Filter runs by name"
          className="tv-filter-input"
        />
        <span className="font-sans text-[11px] text-ink-muted">
          {isActive
            ? `${matchCount} of ${runs.length} runs match`
            : `${runs.length} runs`}
        </span>
        {isActive && (
          <button type="button" className="font-sans text-[11px] underline" onClick={onClear}>
            clear
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <Group
          legend="type"
          options={tally(runs.map((run) => run.run_type))}
          selected={filters.runTypes}
          onToggle={(value) => toggle("runTypes", value)}
        />
        <Group
          legend="status"
          options={tally(runs.map(effectiveStatus))}
          selected={filters.statuses}
          onToggle={(value) => toggle("statuses", value)}
        />
      </div>
    </div>
  );
}
