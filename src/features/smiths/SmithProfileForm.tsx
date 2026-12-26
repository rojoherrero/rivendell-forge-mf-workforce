import type { FormEvent } from "react";
import type { Rank, Smith, Specialty } from "../../api/workforceClients";
import {
  ALL_RANKS,
  ALL_SPECIALTIES,
  RankBadge,
  SPECIALTY_LABELS,
  SpecialtyBadge,
} from "./SmithBadges";

export interface SmithProfileFormProps {
  displayName: string;
  rank: Rank;
  specialties: Specialty[];
  bio: string;
  isPending: boolean;
  onDisplayNameChange: (value: string) => void;
  onRankChange: (value: Rank) => void;
  onToggleSpecialty: (spec: Specialty) => void;
  onBioChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function SmithReadOnlySummary({ smith }: { smith: Smith }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium tracking-wide text-mithril-500 uppercase">
          Forge Rank
        </p>
        <div className="mt-1.5">
          <RankBadge rank={smith.rank} />
        </div>
      </div>
      <div>
        <p className="text-xs font-medium tracking-wide text-mithril-500 uppercase">
          Specialties
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {smith.specialties.length > 0 ? (
            smith.specialties.map((s) => (
              <SpecialtyBadge key={s} specialty={s} />
            ))
          ) : (
            <span className="text-xs text-mithril-500">
              No specialties recorded yet.
            </span>
          )}
        </div>
      </div>
      <div>
        <p className="text-xs font-medium tracking-wide text-mithril-500 uppercase">
          Bio
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-mithril-100">
          {smith.bio || "No artisan notes yet."}
        </p>
      </div>
    </div>
  );
}

export function SmithProfileForm({
  displayName,
  rank,
  specialties,
  bio,
  isPending,
  onDisplayNameChange,
  onRankChange,
  onToggleSpecialty,
  onBioChange,
  onCancel,
  onSubmit,
}: SmithProfileFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="smith-display-name"
          className="mb-1.5 block text-xs font-medium tracking-wide text-mithril-300 uppercase"
        >
          Display Name
        </label>
        <input
          id="smith-display-name"
          type="text"
          required
          maxLength={120}
          value={displayName}
          onChange={(e) => onDisplayNameChange(e.target.value)}
          className="w-full rounded-xl border border-forge-border bg-forge-void/80 px-3.5 py-2 text-sm text-mithril-50 focus:border-ember-400 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="smith-rank"
          className="mb-1.5 block text-xs font-medium tracking-wide text-mithril-300 uppercase"
        >
          Forge Rank
        </label>
        <select
          id="smith-rank"
          value={rank}
          onChange={(e) => onRankChange(e.target.value as Rank)}
          className="w-full rounded-xl border border-forge-border bg-forge-void/80 px-3.5 py-2 text-sm text-mithril-50 focus:border-ember-400 focus:outline-none"
        >
          {ALL_RANKS.map((r) => (
            <option key={r} value={r}>
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="mb-2 block text-xs font-medium tracking-wide text-mithril-300 uppercase">
          Craft Specialties
        </span>
        <div className="flex flex-wrap gap-2">
          {ALL_SPECIALTIES.map((spec) => {
            const active = specialties.includes(spec);
            return (
              <button
                key={spec}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleSpecialty(spec)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-ember-400/60 bg-ember-500/15 text-ember-300"
                    : "border-forge-border bg-forge-void/70 text-mithril-300 hover:border-mithril-500"
                }`}
              >
                {SPECIALTY_LABELS[spec]}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="smith-bio"
          className="mb-1.5 block text-xs font-medium tracking-wide text-mithril-300 uppercase"
        >
          Artisan Lore & Bio
        </label>
        <textarea
          id="smith-bio"
          rows={4}
          maxLength={500}
          value={bio}
          onChange={(e) => onBioChange(e.target.value)}
          placeholder="Notable works, mastery of mithril or runes..."
          className="w-full rounded-xl border border-forge-border bg-forge-void/80 px-3.5 py-2 text-sm text-mithril-50 placeholder:text-mithril-500 focus:border-ember-400 focus:outline-none"
        />
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-forge-border px-4 py-2 text-sm font-medium text-mithril-300 transition hover:text-mithril-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-gradient-to-r from-ember-500 to-ember-400 px-4 py-2 text-sm font-semibold text-forge-void transition hover:brightness-110 disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </form>
  );
}
