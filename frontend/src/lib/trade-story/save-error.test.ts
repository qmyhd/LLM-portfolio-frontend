import { describe, expect, it } from "vitest";
import { saveErrorText } from "./save-error";

describe("saveErrorText (final review F7)", () => {
  it("shows a backend string as is", () => {
    expect(saveErrorText({ error: "Unknown order" }, "Could not save")).toBe("Unknown order");
  });
  it("never renders a FastAPI 422 detail array", () => {
    const detail = [{ type: "too_long", loc: ["body", "notes"], msg: "too long", input: "x" }];
    expect(saveErrorText({ error: detail }, "Could not save")).toBe("Couldn't save: check the values");
    expect(saveErrorText({ error: { msg: "x" } }, "Could not save")).toBe("Couldn't save: check the values");
  });
  it("falls back when there is no error field", () => {
    expect(saveErrorText({}, "Could not save the review")).toBe("Could not save the review");
    expect(saveErrorText(null, "Could not save")).toBe("Could not save");
    expect(saveErrorText({ error: "" }, "Could not save")).toBe("Could not save");
  });
});
