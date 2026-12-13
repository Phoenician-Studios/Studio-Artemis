// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import { addProjectForClient } from "./project-actions";

const adminProjects = vi.hoisted(() => ({ addProjectForClient: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/admin-project-service", () => ({
  getAdminProjectService: () => adminProjects,
}));

const form = {
  services: ["web-app"],
  budget: "5k-10k",
  timeline: "3-6-months",
  company: " Analytical Engines ",
  website: "",
  problem: "A booking portal for the workshop.",
  status: "won",
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue({ uid: "admin-uid", isAdmin: true });
  adminProjects.addProjectForClient.mockResolvedValue({ id: "req_new" });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("addProjectForClient", () => {
  it("adds the parsed project to the client and refreshes the page", async () => {
    expect(await addProjectForClient("ada-uid", form)).toEqual({
      status: "success",
    });

    expect(requireAdmin).toHaveBeenCalledWith("/admin/clients/ada-uid");
    expect(adminProjects.addProjectForClient).toHaveBeenCalledWith("ada-uid", {
      services: ["web-app"],
      budget: "5k-10k",
      timeline: "3-6-months",
      company: "Analytical Engines",
      problem: "A booking portal for the workshop.",
      status: "won",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(addProjectForClient("ada-uid", form)).rejects.toThrow("404");
    expect(adminProjects.addProjectForClient).not.toHaveBeenCalled();
  });

  it("checks the admin claim before rejecting a client id that can't be a document", async () => {
    expect(await addProjectForClient("a/b", form)).toEqual({
      status: "error",
      message: "That client isn't valid.",
    });
    expect(requireAdmin).toHaveBeenCalledWith("/admin/clients");
    expect(adminProjects.addProjectForClient).not.toHaveBeenCalled();
  });

  it("returns the first problem with the form", async () => {
    expect(
      await addProjectForClient("ada-uid", { ...form, services: [] }),
    ).toEqual({ status: "error", message: "Pick at least one service." });
    expect(adminProjects.addProjectForClient).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("explains a client whose account was deleted", async () => {
    adminProjects.addProjectForClient.mockRejectedValue(
      new ClientNotFoundError("ada-uid"),
    );

    expect(await addProjectForClient("ada-uid", form)).toEqual({
      status: "error",
      message: "This client's account no longer exists.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks to try again when saving fails", async () => {
    adminProjects.addProjectForClient.mockRejectedValue(new Error("offline"));

    expect(await addProjectForClient("ada-uid", form)).toEqual({
      status: "error",
      message: "We couldn't add the project. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});
