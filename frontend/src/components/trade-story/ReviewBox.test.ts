import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NOTES_MAX } from "@/types/api";
import { ReviewBox } from "./ReviewBox";

const render = () =>
  renderToStaticMarkup(createElement(ReviewBox, { orderId: "rklb-1", review: undefined, onSaved: () => {} }));

describe("ReviewBox", () => {
  it("leaves Save enabled", () => {
    expect(render()).not.toMatch(/<button[^>]*disabled=""[^>]*>Save review<\/button>/);
  });
});

describe("ReviewBox limits (final review F7)", () => {
  it("caps the notes at the backend's NOTES_MAX", () => {
    expect(NOTES_MAX).toBe(4000);
    expect(render()).toMatch(/<textarea[^>]*maxLength="4000"/i);
  });
});
