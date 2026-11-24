import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewBox } from "./ReviewBox";

const render = (sample: boolean) =>
  renderToStaticMarkup(createElement(ReviewBox, { orderId: "rklb-1", review: undefined, onSaved: () => {}, sample }));

describe("ReviewBox in fixture mode", () => {
  it("disables Save and says saving is off", () => {
    const html = render(true);
    expect(html).toContain("Sample data: saving is off");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Save review<\/button>/);
  });
  it("saves normally outside fixture mode", () => {
    const html = render(false);
    expect(html).not.toContain("Sample data");
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Save review<\/button>/);
  });
});
