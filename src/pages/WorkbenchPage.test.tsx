import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkbenchPage } from "./WorkbenchPage";
import {
  jsonResp,
  PATRON_USER,
  renderRemote,
  SAMPLE_SMITH,
  SMITH_USER,
  STEWARD_USER,
} from "../test/testUtils";

function deferredResponse() {
  let resolve!: (res: Response) => void;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("Workforce MFE — WorkbenchPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns null when no authenticated user is present", () => {
    const { container } = renderRemote(<WorkbenchPage />, { user: null });
    expect(
      screen.queryByRole("heading", { name: "My Workbench" }),
    ).not.toBeInTheDocument();
    expect(container.querySelector("section")).toBeNull();
  });

  it("renders smith workbench, roles, specialties, bio, and updates availability & cache", async () => {
    const user = userEvent.setup();
    let capturedAvailability = "";
    const pendingPut = deferredResponse();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (url.pathname === "/v1/smiths/me" && req.method === "GET") {
        return jsonResp(SAMPLE_SMITH);
      }
      if (
        url.pathname === `/v1/smiths/${SMITH_USER.id}/availability` &&
        req.method === "PUT"
      ) {
        const body = (await req.json()) as { availability: string };
        capturedAvailability = body.availability;
        return pendingPut.promise;
      }
      return new Response("not found", { status: 404 });
    });

    const { queryClient } = renderRemote(<WorkbenchPage />, { user: SMITH_USER });
    const setQueryDataSpy = vi.spyOn(queryClient, "setQueryData");
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    expect(
      await screen.findByRole("heading", { name: "My Workbench" }),
    ).toBeInTheDocument();
    expect(screen.getByText("smith")).toBeInTheDocument();
    expect(await screen.findByText("Mithril Work")).toBeInTheDocument();
    expect(screen.getByText("Artisan of Eregion")).toBeInTheDocument();
    expect(queryClient.getQueryData(["my-smith"])).toEqual(SAMPLE_SMITH);

    const forgingBtn = screen.getByRole("button", { name: /^forging$/i });
    await user.click(forgingBtn);

    await waitFor(() => expect(forgingBtn).toBeDisabled());

    const updated = { ...SAMPLE_SMITH, availability: "forging" as const };
    pendingPut.resolve(jsonResp(updated));

    const toast = (await screen.findByText("Workbench status updated")).closest(
      "[role='status']",
    );
    expect(toast).toHaveAttribute("data-tone", "success");
    expect(toast).toHaveTextContent("Availability set to forging");
    expect(capturedAvailability).toBe("forging");
    expect(setQueryDataSpy).toHaveBeenCalledWith(["my-smith"], updated);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["smiths"] });
  });

  it("handles smith workbench load errors (500 and 204) with fallback message", async () => {
    let mode: "error" | "empty" = "error";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      if (mode === "error") return jsonResp({}, 500);
      return new Response(null, { status: 204 });
    });

    const first = renderRemote(<WorkbenchPage />, { user: SMITH_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your smith workbench profile",
    );
    first.unmount();

    mode = "empty";
    renderRemote(<WorkbenchPage />, { user: SMITH_USER });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your smith workbench profile",
    );
  });

  it("surfaces error toasts (custom, fallback 500, and 204), hides empty bio, and disables buttons for inactive smiths", async () => {
    const user = userEvent.setup();
    let putAttempt = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (url.pathname === "/v1/smiths/me") {
        return jsonResp({ ...SAMPLE_SMITH, specialties: [], bio: "" });
      }
      if (url.pathname === `/v1/smiths/${SMITH_USER.id}/availability`) {
        putAttempt += 1;
        if (putAttempt === 1) {
          return jsonResp(
            { code: "conflict", message: "Smith is deactivated" },
            409,
          );
        }
        if (putAttempt === 2) return jsonResp({}, 500);
        return new Response(null, { status: 204 });
      }
      return new Response("not found", { status: 404 });
    });

    const activeView = renderRemote(<WorkbenchPage />, { user: SMITH_USER });

    expect(
      await screen.findByText(/Ask a Steward or Master Smith/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Bio$/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    const errToast1 = (await screen.findByText("Smith is deactivated")).closest(
      "[role='status']",
    );
    expect(errToast1).toHaveAttribute("data-tone", "error");
    expect(errToast1).toHaveTextContent("Could not update availability");

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    expect(
      await screen.findByText("Failed to update availability"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^resting$/i }));
    await waitFor(() =>
      expect(screen.getAllByText("Failed to update availability")).toHaveLength(2),
    );
    activeView.unmount();

    // Inactive smith: all availability buttons disabled
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResp({ ...SAMPLE_SMITH, active: false }),
    );
    renderRemote(<WorkbenchPage />, { user: SMITH_USER });
    await screen.findByText("Artisan of Eregion");
    expect(screen.getByRole("button", { name: /^available$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^forging$/i })).toBeDisabled();
  });

  it("displays steward and patron oversight guidance for non-worker roles", async () => {
    const { unmount } = renderRemote(<WorkbenchPage />, { user: STEWARD_USER });
    expect(
      await screen.findByText("Steward Oversight Account"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Steward Console/i }),
    ).toBeInTheDocument();
    unmount();

    renderRemote(<WorkbenchPage />, { user: PATRON_USER });
    expect(await screen.findByText("Patron Account")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Open Steward Console/i }),
    ).not.toBeInTheDocument();
  });
});
