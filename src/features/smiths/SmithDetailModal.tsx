import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "forge_shell/api";
import { useAuth } from "forge_shell/auth";
import { useToast } from "forge_shell/toast";
import { ModalShell, StatusBadge } from "forge_shell/ui";
import {
  smithsClient,
  type Availability,
  type Rank,
  type Smith,
  type Specialty,
} from "../../api/workforceClients";
import { SmithAvailabilityPanel } from "./SmithAvailabilityPanel";
import { SmithProfileForm, SmithReadOnlySummary } from "./SmithProfileForm";

export interface SmithDetailModalProps {
  smith: Smith;
  onClose: () => void;
}

export function SmithDetailModal({ smith, onClose }: SmithDetailModalProps) {
  const { user, canManageProfiles, isWorker } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canEditProfile = canManageProfiles && smith.active;
  const canEditAvailability =
    smith.active &&
    (canManageProfiles || (isWorker && user?.id === smith.identity_id));

  const [displayName, setDisplayName] = useState(smith.display_name);
  const [rank, setRank] = useState<Rank>(smith.rank);
  const [specialties, setSpecialties] = useState<Specialty[]>(smith.specialties);
  const [bio, setBio] = useState(smith.bio);
  const [availability, setAvailability] = useState<Availability>(smith.availability);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(smith.display_name);
    setRank(smith.rank);
    setSpecialties(smith.specialties);
    setBio(smith.bio);
    setAvailability(smith.availability);
    setFormError(null);
  }, [smith]);

  function invalidateSmithQueries() {
    void queryClient.invalidateQueries({ queryKey: ["smiths"] });
    void queryClient.invalidateQueries({ queryKey: ["my-smith"] });
  }

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await smithsClient.PATCH("/v1/smiths/{identity_id}", {
        params: { path: { identity_id: smith.identity_id } },
        body: { display_name: displayName.trim(), rank, specialties, bio },
      });
      if (error || !data) {
        throw new Error(extractApiError(error, "Failed to update smith profile").message);
      }
      return data;
    },
    onSuccess: (updated) => {
      invalidateSmithQueries();
      pushToast("success", "Smith profile updated", `${updated.display_name} (${updated.rank})`);
      onClose();
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const updateAvailabilityMutation = useMutation({
    mutationFn: async (next: Availability) => {
      const { data, error } = await smithsClient.PUT(
        "/v1/smiths/{identity_id}/availability",
        {
          params: { path: { identity_id: smith.identity_id } },
          body: { availability: next },
        },
      );
      if (error || !data) {
        throw new Error(extractApiError(error, "Failed to update smith availability").message);
      }
      return data;
    },
    onSuccess: (updated) => {
      setAvailability(updated.availability);
      invalidateSmithQueries();
      pushToast(
        "success",
        "Availability updated",
        `${updated.display_name} is now ${updated.availability}`,
      );
    },
    onError: (err: Error) => setFormError(err.message),
  });

  function toggleSpecialty(spec: Specialty) {
    setSpecialties((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec],
    );
  }

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    updateProfileMutation.mutate();
  }

  return (
    <ModalShell
      ariaLabel={`Smith details for ${smith.display_name}`}
      title={smith.display_name}
      titleAdornment={<StatusBadge status={smith.active} />}
      subtitle={smith.email || smith.identity_id}
      size="detail"
      onClose={onClose}
    >
      <div className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-crimson-500/40 bg-crimson-500/10 px-4 py-3 text-sm text-crimson-400"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div>
            {canEditProfile ? (
              <SmithProfileForm
                displayName={displayName}
                rank={rank}
                specialties={specialties}
                bio={bio}
                isPending={updateProfileMutation.isPending}
                onDisplayNameChange={setDisplayName}
                onRankChange={setRank}
                onToggleSpecialty={toggleSpecialty}
                onBioChange={setBio}
                onCancel={onClose}
                onSubmit={handleSaveProfile}
              />
            ) : (
              <SmithReadOnlySummary smith={smith} />
            )}
          </div>

          <div className="space-y-4">
            <SmithAvailabilityPanel
              availability={availability}
              canEdit={canEditAvailability}
              isPending={updateAvailabilityMutation.isPending}
              onSelect={(av) => updateAvailabilityMutation.mutate(av)}
            />

            {!smith.active && (
              <div className="rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-4 py-3 text-xs text-crimson-400">
                This smith is deactivated and read-only. Re-assign a worker role
                in the Steward Console to reactivate them.
              </div>
            )}

            <section className="rounded-xl border border-forge-border/80 bg-forge-void/50 p-3.5 font-mono text-[11px] text-mithril-400">
              <p className="mb-1.5 font-sans text-[11px] font-semibold tracking-wider text-mithril-300 uppercase">
                Record Metadata
              </p>
              <p className="truncate">identity_id: {smith.identity_id}</p>
              <p>updated_at: {new Date(smith.updated_at).toLocaleString()}</p>
            </section>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
