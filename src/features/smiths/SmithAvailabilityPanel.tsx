import type { Availability } from "../../api/workforceClients";
import { ALL_AVAILABILITIES, AvailabilityBadge } from "./SmithBadges";

export interface SmithAvailabilityPanelProps {
  availability: Availability;
  canEdit: boolean;
  isPending: boolean;
  onSelect: (next: Availability) => void;
}

export function SmithAvailabilityPanel({
  availability,
  canEdit,
  isPending,
  onSelect,
}: SmithAvailabilityPanelProps) {
  return (
    <section className="rounded-xl border border-forge-border bg-forge-slate/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-mithril-300 uppercase">
          Workshop Availability
        </h3>
        <AvailabilityBadge availability={availability} />
      </div>
      {canEdit ? (
        <div className="grid grid-cols-2 gap-2">
          {ALL_AVAILABILITIES.map((av) => (
            <button
              key={av}
              type="button"
              disabled={isPending}
              aria-pressed={availability === av}
              onClick={() => onSelect(av)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition ${
                availability === av
                  ? "border-ember-400/60 bg-ember-500/15 text-ember-300"
                  : "border-forge-border bg-forge-void/70 text-mithril-300 hover:border-mithril-500 hover:text-mithril-50"
              }`}
            >
              {av}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-mithril-500">
          Only stewards, master smiths, or the smith themselves can change
          availability.
        </p>
      )}
    </section>
  );
}
