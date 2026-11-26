import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/seo/json-ld";

const scriptText = (container: HTMLElement) =>
  container.querySelector('script[type="application/ld+json"]')?.textContent;

describe("JsonLd", () => {
  it("renders the data as a JSON-LD script", () => {
    const { container } = render(<JsonLd data={{ name: "Studio Artemis" }} />);

    expect(JSON.parse(scriptText(container) ?? "")).toEqual({
      name: "Studio Artemis",
    });
  });

  it("escapes angle brackets so a value can't close the script tag", () => {
    const { container } = render(
      <JsonLd data={{ name: "</script><script>alert(1)</script>" }} />,
    );

    expect(scriptText(container)).not.toContain("</script>");
    expect(JSON.parse(scriptText(container) ?? "")).toEqual({
      name: "</script><script>alert(1)</script>",
    });
  });
});
