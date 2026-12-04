import { describe, expect, it } from "vitest";
import { fitFromLandmarks, type Point } from "./fit";
describe("natural face fitting", () => {
  const points = () => { const pts: Point[] = []; pts[33] = { x: .35, y: .4, z: 0 }; pts[263] = { x: .65, y: .4, z: 0 }; pts[168] = { x: .5, y: .42 }; return pts; };
  it("places a frontal frame at the bridge and scales to the eye span", () => {
    const fit = fitFromLandmarks(points(), 1);
    expect(fit?.x).toBe(.5); expect(fit?.w).toBeCloseTo(.456); expect(fit?.yaw).toBe(0);
  });
  it("adjusts frame rotation and depth when the head turns", () => {
    const pts = points(); pts[263] = { x: .65, y: .45, z: -.15 };
    const fit = fitFromLandmarks(pts, 1);
    expect(fit?.yaw).toBeGreaterThan(.4); expect(fit?.angle).toBeGreaterThan(.1);
  });
  it("does not render a face fit without both eyes", () => { expect(fitFromLandmarks([], 1)).toBeNull(); });
});