import { describe, expect, it, vi } from "vitest";
import { disposeHandle, makeChartHandle, setMarkersIfLive } from "@/lib/chart-handle";

describe("chart handle", () => {
  it("sets markers on a live chart", () => {
    const candle = { setMarkers: vi.fn() };
    const h = makeChartHandle({}, candle);
    expect(setMarkersIfLive(h, [{ id: "a" }])).toBe(true);
    expect(candle.setMarkers).toHaveBeenCalledWith([{ id: "a" }]);
  });
  it("does not touch a removed chart (same-key data change)", () => {
    const candle = {
      setMarkers: vi.fn(() => {
        throw new Error("Object is disposed");
      }),
    };
    const h = makeChartHandle({}, candle);
    disposeHandle(h);
    expect(setMarkersIfLive(h, [])).toBe(false);
    expect(candle.setMarkers).not.toHaveBeenCalled();
  });
  it("swallows a disposed error from a chart removed behind our back", () => {
    const candle = {
      setMarkers: vi.fn(() => {
        throw new Error("Object is disposed");
      }),
    };
    expect(setMarkersIfLive(makeChartHandle({}, candle), [])).toBe(false);
  });
});
