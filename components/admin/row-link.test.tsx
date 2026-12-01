import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LinkedRow, RowLink } from "@/components/admin/row-link";
import { Table, TableBody, TableCell } from "@/components/ui/table";

const renderRow = () =>
  render(
    <Table>
      <TableBody>
        <LinkedRow>
          <TableCell>
            <RowLink href="/admin/clients/client-1">Grace Hopper</RowLink>
          </TableCell>
          <TableCell>Client</TableCell>
        </LinkedRow>
      </TableBody>
    </Table>,
  );

describe("RowLink", () => {
  it("links by its text", () => {
    renderRow();

    expect(screen.getByRole("link", { name: "Grace Hopper" })).toHaveAttribute(
      "href",
      "/admin/clients/client-1",
    );
  });

  // A pseudo-element covering the row takes taps anywhere on it, so the row
  // works as one big target without nesting cells inside the link.
  it("stretches over its row, which it is positioned against", () => {
    renderRow();

    expect(screen.getByRole("link")).toHaveClass(
      "after:absolute",
      "after:inset-0",
    );
    expect(screen.getByRole("row")).toHaveClass("relative");
  });
});
