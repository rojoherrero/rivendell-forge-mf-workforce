import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SmithDetailModal } from "./SmithDetailModal";
import { SmithProfileForm } from "./SmithProfileForm";
import {
  jsonResp,
  PATRON_USER,
  renderRemote,
  SAMPLE_SMITH,
  SMITH_USER,
  STEWARD_USER,
} from "../../test/testUtils";

function deferredResponse() {
  let resolve!: (res: Response) => void;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("Workforce MFE — Smiths feature components", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows steward to update availability, toggle specialties, and save trimmed profile", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let capturedAvailabilityBody: unknown = null;
    let capturedProfileBody: unknown = null;
    const multiSpecSmith = {
      ...SAMPLE_SMITH,
      specialties: ["mithril_work", "jewelry"] as ("mithril_work" | "jewelry")[],
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}/availability` &&
        req.method === "PUT"
      ) {
        capturedAvailabilityBody = await req.json();
        return jsonResp({ ...multiSpecSmith, availability: "forging" });
      }
      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}` &&
        req.method === "PATCH"
      ) {
        capturedProfileBody = await req.json();
        return jsonResp({
          ...multiSpecSmith,
          display_name: "Lord Celebrimbor",
          rank: "master",
        });
      }
      return new Response("not found", { status: 404 });
    });

    const { queryClient } = renderRemote(
      <SmithDetailModal smith={multiSpecSmith} onClose={onClose} />,
      { user: STEWARD_USER },
    );
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const dialog = await screen.findByRole("dialog", {
      name: /Smith details for Celebrimbor/i,
    });
    expect(dialog).toHaveAttribute("data-size", "detail");
    expect(screen.getByText(SAMPLE_SMITH.email)).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(
      screen.getByText(`identity_id: ${SAMPLE_SMITH.identity_id}`),
    ).toBeInTheDocument();

    // Verify aria-pressed states in SmithAvailabilityPanel
    expect(screen.getByRole("button", { name: /^available$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^forging$/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await user.click(screen.getByRole("button", { name: /^forging$/i }));
    const availToast = (await screen.findByText("Availability updated")).closest(
      "[role='status']",
    );
    expect(availToast).toHaveAttribute("data-tone", "success");
    expect(availToast).toHaveTextContent("Celebrimbor is now forging");
    expect(capturedAvailabilityBody).toEqual({ availability: "forging" });
    expect(screen.getByRole("button", { name: /^forging$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /^available$/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["smiths"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["my-smith"] });
    invalidateSpy.mockClear();

    // Add blades, remove mithril_work (leaving jewelry + blades)
    await user.click(screen.getByRole("button", { name: /^Blades$/i }));
    await user.click(screen.getByRole("button", { name: /^Mithril Work$/i }));
    await user.clear(screen.getByLabelText(/Display Name/i));
    await user.type(screen.getByLabelText(/Display Name/i), "  Lord Celebrimbor  ");
    await user.selectOptions(screen.getByLabelText(/Forge Rank/i), "master");
    await user.clear(screen.getByLabelText(/Artisan Lore & Bio/i));
    await user.type(
      screen.getByLabelText(/Artisan Lore & Bio/i),
      "Master of Eregion rings.",
    );

    const form = screen.getByLabelText(/Display Name/i).closest("form")!;
    expect(fireEvent.submit(form)).toBe(false);

    const profToast = (await screen.findByText("Smith profile updated")).closest(
      "[role='status']",
    );
    expect(profToast).toHaveAttribute("data-tone", "success");
    expect(profToast).toHaveTextContent("Lord Celebrimbor (master)");
    expect(capturedProfileBody).toEqual({
      display_name: "Lord Celebrimbor",
      rank: "master",
      specialties: ["jewelry", "blades"],
      bio: "Master of Eregion rings.",
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["smiths"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["my-smith"] });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("handles API errors, fallback messages, error reset on resubmit, and prop-change sync", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let availAttempt = 0;
    let profAttempt = 0;
    const pendingProfile = deferredResponse();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}/availability` &&
        req.method === "PUT"
      ) {
        availAttempt += 1;
        if (availAttempt === 1) {
          return jsonResp({ code: "invalid_state", message: "Forge furnace offline" }, 409);
        }
        if (availAttempt === 2) return jsonResp({}, 500);
        return new Response(null, { status: 204 });
      }
      if (
        url.pathname === `/v1/smiths/${SAMPLE_SMITH.identity_id}` &&
        req.method === "PATCH"
      ) {
        profAttempt += 1;
        if (profAttempt === 1) {
          return jsonResp({ code: "validation_error", message: "Invalid rank transition" }, 422);
        }
        if (profAttempt === 2) return jsonResp({}, 500);
        if (profAttempt === 3) return new Response(null, { status: 204 });
        return pendingProfile.promise;
      }
      return new Response("not found", { status: 404 });
    });

    const { rerender } = renderRemote(
      <SmithDetailModal smith={SAMPLE_SMITH} onClose={onClose} />,
      { user: STEWARD_USER },
    );

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Forge furnace offline");

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update smith availability",
    );

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update smith availability",
    );

    await user.click(screen.getByRole("button", { name: /Save Profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid rank transition");

    await user.click(screen.getByRole("button", { name: /Save Profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update smith profile",
    );

    await user.click(screen.getByRole("button", { name: /Save Profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to update smith profile",
    );

    // Resubmitting clears formError while pending
    await user.click(screen.getByRole("button", { name: /Save Profile/i }));
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    });
    pendingProfile.resolve(jsonResp({ code: "err", message: "Still failing" }, 500));
    expect(await screen.findByRole("alert")).toHaveTextContent("Still failing");

    // Mutate local state, then swap smith prop -> useEffect resets all fields & subtitle falls back to identity_id
    await user.clear(screen.getByLabelText(/Display Name/i));
    await user.type(screen.getByLabelText(/Display Name/i), "Dirty Name");
    const otherSmith = {
      ...SAMPLE_SMITH,
      identity_id: "99999999-9999-9999-9999-999999999999",
      email: "",
      display_name: "Telchar",
      rank: "apprentice" as const,
      specialties: ["armor" as const],
      bio: "Forged Narsil",
      availability: "resting" as const,
    };
    rerender(<SmithDetailModal smith={otherSmith} onClose={onClose} />);

    expect(screen.getByText(otherSmith.identity_id)).toBeInTheDocument();
    expect(screen.getByLabelText(/Display Name/i)).toHaveValue("Telchar");
    expect(screen.getByLabelText(/Forge Rank/i)).toHaveValue("apprentice");
    expect(screen.getByLabelText(/Artisan Lore & Bio/i)).toHaveValue("Forged Narsil");
    expect(screen.getByRole("button", { name: /^Armor$/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Mithril Work$/i })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /^resting$/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("enforces RBAC availability/profile edit permissions across own smith, other smith, steward on inactive, patron, and null user", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResp({ ...SAMPLE_SMITH, availability: "resting" }),
    );

    // 1) Own active smith can edit availability, not profile
    const ownView = renderRemote(
      <SmithDetailModal smith={SAMPLE_SMITH} onClose={vi.fn()} />,
      { user: SMITH_USER },
    );
    expect(screen.getByText("Mithril Work")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save Profile/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(await screen.findByText("Availability updated")).toBeInTheDocument();
    ownView.unmount();

    // 2) Different worker cannot edit another smith's availability
    const otherSmith = { ...SAMPLE_SMITH, identity_id: "88888888-8888-8888-8888-888888888888" };
    const otherView = renderRemote(
      <SmithDetailModal smith={otherSmith} onClose={vi.fn()} />,
      { user: SMITH_USER },
    );
    expect(screen.queryByRole("button", { name: /^resting$/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Only stewards, master smiths, or the smith themselves/i)).toBeInTheDocument();
    otherView.unmount();

    // 3) Steward viewing inactive smith cannot edit availability or profile
    const inactiveSmith = { ...SAMPLE_SMITH, active: false, specialties: [], bio: "" };
    const inactiveView = renderRemote(
      <SmithDetailModal smith={inactiveSmith} onClose={vi.fn()} />,
      { user: STEWARD_USER },
    );
    expect(screen.getByText(/This smith is deactivated and read-only/i)).toBeInTheDocument();
    expect(screen.getByText("Deactivated")).toBeInTheDocument();
    expect(screen.getByText(/No specialties recorded yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No artisan notes yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^forging$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save Profile/i })).not.toBeInTheDocument();
    inactiveView.unmount();

    // 4) Patron and null user viewing active smith are read-only without crashing
    const patronView = renderRemote(
      <SmithDetailModal smith={SAMPLE_SMITH} onClose={vi.fn()} />,
      { user: PATRON_USER },
    );
    expect(screen.queryByRole("button", { name: /^forging$/i })).not.toBeInTheDocument();
    patronView.unmount();

    renderRemote(<SmithDetailModal smith={SAMPLE_SMITH} onClose={vi.fn()} />, {
      user: null,
    });
    expect(screen.queryByRole("button", { name: /^forging$/i })).not.toBeInTheDocument();
  });

  it("formats rank labels and pending button state in SmithProfileForm", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    const { rerender } = renderRemote(
      <SmithProfileForm
        displayName="Celebrimbor"
        rank="journeyman"
        specialties={["mithril_work"]}
        bio="Artisan"
        isPending={false}
        onDisplayNameChange={vi.fn()}
        onRankChange={vi.fn()}
        onToggleSpecialty={vi.fn()}
        onBioChange={vi.fn()}
        onCancel={onCancel}
        onSubmit={(e) => e.preventDefault()}
      />,
    );

    const options = Array.from(
      screen.getByLabelText(/Forge Rank/i).querySelectorAll("option"),
    ).map((opt) => opt.textContent);
    expect(options).toEqual(["Apprentice", "Journeyman", "Master"]);
    expect(screen.getByRole("button", { name: "Save Profile" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(
      <SmithProfileForm
        displayName="Celebrimbor"
        rank="journeyman"
        specialties={["mithril_work"]}
        bio="Artisan"
        isPending={true}
        onDisplayNameChange={vi.fn()}
        onRankChange={vi.fn()}
        onToggleSpecialty={vi.fn()}
        onBioChange={vi.fn()}
        onCancel={onCancel}
        onSubmit={(e) => e.preventDefault()}
      />,
    );
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
  });
});
