import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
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

describe("Workforce MFE — WorkbenchPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders smith workbench and updates availability on button click", async () => {
    const user = userEvent.setup();
    let capturedAvailability = "";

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
        return jsonResp({ ...SAMPLE_SMITH, availability: body.availability });
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<WorkbenchPage />, { user: SMITH_USER });

    expect(
      await screen.findByRole("heading", { name: "My Workbench" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Artisan of Eregion")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^forging$/i }));

    expect(
      await screen.findByText(/Workbench status updated/i),
    ).toBeInTheDocument();
    expect(capturedAvailability).toBe("forging");
  });

  it("surfaces error toast when availability update fails", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const req = input instanceof Request ? input : new Request(input);
      const url = new URL(req.url, "http://localhost:8080");

      if (url.pathname === "/v1/smiths/me") {
        return jsonResp({ ...SAMPLE_SMITH, specialties: [], bio: "" });
      }
      if (url.pathname === `/v1/smiths/${SMITH_USER.id}/availability`) {
        return jsonResp(
          { code: "conflict", message: "Smith is deactivated" },
          409,
        );
      }
      return new Response("not found", { status: 404 });
    });

    renderRemote(<WorkbenchPage />, { user: SMITH_USER });

    expect(
      await screen.findByText(/Ask a Steward or Master Smith/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^resting$/i }));

    expect(
      await screen.findByText(/Could not update availability/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Smith is deactivated/i)).toBeInTheDocument();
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
