// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientNotFoundError } from "@/lib/services/admin-client-service";
import {
  OpenCheckoutsNotExpiredError,
  ProjectCheckoutCompletedError,
  ProjectHasBillingError,
  ProjectNotWonError,
  ProjectRequestNotFoundError,
} from "@/lib/services/project-request-errors";
import {
  addProjectForClient,
  changeDeliveryStatus,
  deleteProject,
  updateProject,
} from "./project-actions";

const adminProjects = vi.hoisted(() => ({
  addProjectForClient: vi.fn(),
  updateProject: vi.fn(),
  changeDeliveryStatus: vi.fn(),
  deleteProject: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);
const requireAdmin = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("next/navigation", () => ({ redirect }));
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
  date: "2024-03-05",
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
      deliveryStatus: "in_progress",
      date: new Date("2024-03-05T00:00:00.000Z"),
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

describe("updateProject", () => {
  it("saves the parsed project and refreshes the page", async () => {
    expect(await updateProject("req_1", form)).toEqual({ status: "success" });

    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/req_1");
    expect(adminProjects.updateProject).toHaveBeenCalledWith(
      "req_1",
      expect.objectContaining({ company: "Analytical Engines" }),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(updateProject("req_1", form)).rejects.toThrow("404");
    expect(adminProjects.updateProject).not.toHaveBeenCalled();
  });

  it("checks the admin claim before rejecting an id that can't be a document", async () => {
    expect(await updateProject("a/b", form)).toEqual({
      status: "error",
      message: "That project isn't valid.",
    });
    expect(requireAdmin).toHaveBeenCalledWith("/admin");
    expect(adminProjects.updateProject).not.toHaveBeenCalled();
  });

  it("returns the first problem with the form", async () => {
    expect(await updateProject("req_1", { ...form, problem: " " })).toEqual({
      status: "error",
      message: "Describe what the project covers.",
    });
    expect(adminProjects.updateProject).not.toHaveBeenCalled();
  });

  it("explains a project that was deleted meanwhile", async () => {
    adminProjects.updateProject.mockRejectedValue(
      new ProjectRequestNotFoundError("req_1"),
    );

    expect(await updateProject("req_1", form)).toEqual({
      status: "error",
      message: "This project no longer exists. Refresh to see the list.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks to try again when saving fails", async () => {
    adminProjects.updateProject.mockRejectedValue(new Error("offline"));

    expect(await updateProject("req_1", form)).toEqual({
      status: "error",
      message: "We couldn't save the project. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("changeDeliveryStatus", () => {
  it("saves the delivery status and refreshes the page", async () => {
    expect(await changeDeliveryStatus("req_1", "in_review")).toEqual({
      status: "success",
    });

    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/req_1");
    expect(adminProjects.changeDeliveryStatus).toHaveBeenCalledWith(
      "req_1",
      "in_review",
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(changeDeliveryStatus("req_1", "completed")).rejects.toThrow(
      "404",
    );
    expect(adminProjects.changeDeliveryStatus).not.toHaveBeenCalled();
  });

  it("rejects an id or a status it doesn't know", async () => {
    const invalid = { status: "error", message: "That status isn't valid." };

    expect(await changeDeliveryStatus("a/b", "completed")).toEqual({
      status: "error",
      message: "That project isn't valid.",
    });
    expect(await changeDeliveryStatus("req_1", "shipped")).toEqual(invalid);
    expect(adminProjects.changeDeliveryStatus).not.toHaveBeenCalled();
  });

  it("explains a project that isn't won", async () => {
    adminProjects.changeDeliveryStatus.mockRejectedValue(
      new ProjectNotWonError("req_1"),
    );

    expect(await changeDeliveryStatus("req_1", "completed")).toEqual({
      status: "error",
      message: "Mark the project as won before setting its delivery status.",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks to try again when saving fails", async () => {
    adminProjects.changeDeliveryStatus.mockRejectedValue(new Error("offline"));

    expect(await changeDeliveryStatus("req_1", "completed")).toEqual({
      status: "error",
      message: "We couldn't save the delivery status. Please try again.",
    });
  });
});

describe("deleteProject", () => {
  it("deletes the project and returns to the requests list", async () => {
    await expect(deleteProject("req_1")).rejects.toThrow("NEXT_REDIRECT");

    expect(requireAdmin).toHaveBeenCalledWith("/admin/requests/req_1");
    expect(adminProjects.deleteProject).toHaveBeenCalledWith("req_1");
    expect(redirect).toHaveBeenCalledWith("/admin");
  });

  it("stops at the admin check for everyone else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(deleteProject("req_1")).rejects.toThrow("404");
    expect(adminProjects.deleteProject).not.toHaveBeenCalled();
  });

  it("rejects an id that can't be a document", async () => {
    expect(await deleteProject("a/b")).toEqual({
      status: "error",
      message: "That project isn't valid.",
    });
    expect(adminProjects.deleteProject).not.toHaveBeenCalled();
  });

  it("says why a project with billing stays", async () => {
    adminProjects.deleteProject.mockRejectedValue(
      new ProjectHasBillingError("req_1"),
    );

    expect(await deleteProject("req_1")).toEqual({
      status: "error",
      message: expect.stringContaining("so it can't be deleted"),
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("explains that a just-paid Checkout kept the project", async () => {
    adminProjects.deleteProject.mockRejectedValue(
      new ProjectCheckoutCompletedError("req_1"),
    );

    expect(await deleteProject("req_1")).toEqual({
      status: "error",
      message:
        "A Stripe Checkout for this project was paid and is still being recorded, so it can't be deleted.",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("explains that open Checkout links kept the project", async () => {
    adminProjects.deleteProject.mockRejectedValue(
      new OpenCheckoutsNotExpiredError("req_1", { cause: new Error("down") }),
    );

    expect(await deleteProject("req_1")).toEqual({
      status: "error",
      message:
        "We couldn't close this project's open Stripe Checkout links, so it wasn't deleted. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("explains a project that was already deleted", async () => {
    adminProjects.deleteProject.mockRejectedValue(
      new ProjectRequestNotFoundError("req_1"),
    );

    expect(await deleteProject("req_1")).toEqual({
      status: "error",
      message: "This project no longer exists. Refresh to see the list.",
    });
  });

  it("asks to try again when deleting fails", async () => {
    adminProjects.deleteProject.mockRejectedValue(new Error("offline"));

    expect(await deleteProject("req_1")).toEqual({
      status: "error",
      message: "We couldn't delete the project. Please try again.",
    });
    expect(console.error).toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
