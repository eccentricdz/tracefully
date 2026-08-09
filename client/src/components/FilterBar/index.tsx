import {
  ChevronsDownUp,
  ChevronsUpDown,
  ListFilter,
  Search,
} from "lucide-react";
import { effectiveStatus } from "../../lib/metrics";
import type { FilterState, RunNode } from "../../types";

interface FilterBarProps {
  runs: RunNode[];
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onClear: () => void;
  matchCount: number;
  isActive: boolean;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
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
    <fieldset className="flex flex-wrap items-center gap-1.5">
      <legend className="tv-label float-left mr-1.5">{legend}</legend>
      {options.map(([value, count]) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected.includes(value)}
          onClick={() => onToggle(value)}
          className="tv-chip"
          style={
            legend === "type"
              ? {
                  ["--chip-accent" as string]: `var(--type-${value}, var(--ink))`,
                }
              : undefined
          }
        >
          {value} <span>{count}</span>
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
  onExpandAll,
  onCollapseAll,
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
      <div className="tv-filter-search">
        <Search
          className="size-3.5 shrink-0 text-ink-muted"
          strokeWidth={2}
          aria-hidden
        />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Filter by name…"
          aria-label="Filter runs by name"
          className="tv-filter-input"
        />
        <span className="shrink-0 font-sans text-[11px] text-ink-muted">
          {isActive
            ? `${matchCount} of ${runs.length} match`
            : `${runs.length} runs`}
        </span>
        {isActive && (
          <button
            type="button"
            className="shrink-0 font-sans text-[11px] underline"
            onClick={onClear}
          >
            clear
          </button>
        )}
      </div>

      <div className="tv-filter-row">
        <div className="tv-filter-chips">
          <ListFilter
            className="size-3.5 shrink-0 text-ink-muted"
            strokeWidth={2}
            aria-hidden
          />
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

        {!isActive && onExpandAll && onCollapseAll && (
          <div className="tv-toolbar">
            <button
              type="button"
              className="tv-toolbar-btn"
              onClick={onExpandAll}
            >
              <ChevronsUpDown
                className="size-3.5"
                strokeWidth={2}
                aria-hidden
              />
              expand all
            </button>
            <button
              type="button"
              className="tv-toolbar-btn"
              onClick={onCollapseAll}
            >
              <ChevronsDownUp
                className="size-3.5"
                strokeWidth={2}
                aria-hidden
              />
              collapse all
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
