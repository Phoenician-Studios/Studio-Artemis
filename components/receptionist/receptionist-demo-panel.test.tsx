import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReceptionistDemoPanel } from "@/components/receptionist/receptionist-demo-panel";
import { receptionistDemo } from "@/lib/content/receptionist-demo";

const connection = vi.hoisted(() => vi.fn(async () => undefined));
const isReceptionistDemoAvailable = vi.hoisted(() => vi.fn(() => true));

vi.mock("next/server", () => ({ connection }));
vi.mock("@/lib/services/receptionist-service", () => ({
  isReceptionistDemoAvailable,
}));

beforeEach(() => {
  connection.mockClear();
  isReceptionistDemoAvailable.mockReturnValue(true);
});

describe("ReceptionistDemoPanel", () => {
  it("waits for a request so a key added after the build still counts", async () => {
    isReceptionistDemoAvailable.mockImplementation(() => {
      expect(connection).toHaveBeenCalled();
      return true;
    });

    render(await ReceptionistDemoPanel());

    expect(connection).toHaveBeenCalledOnce();
  });

  it("offers a live call once the receptionist is configured", async () => {
    render(await ReceptionistDemoPanel());

    expect(screen.getByRole("button", { name: "Start a call" })).toBeVisible();
  });

  it("says the demo is coming soon until then", async () => {
    isReceptionistDemoAvailable.mockReturnValue(false);

    render(await ReceptionistDemoPanel());

    expect(screen.getByText(receptionistDemo.comingSoon)).toBeVisible();
  });
});
