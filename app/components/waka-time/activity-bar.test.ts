import { describe, expect, it } from "vitest";
import { barWidthPercent } from "./activity-bar.ts";

describe("barWidthPercent", () => {
	it("最大値を 100% として割合を返す", () => {
		expect(barWidthPercent(24.54, 24.54)).toBe(100);
		expect(barWidthPercent(12.27, 24.54)).toBeCloseTo(50);
		expect(barWidthPercent(0, 24.54)).toBe(0);
	});
	it("0..100 の範囲に収める", () => {
		expect(barWidthPercent(150, 100)).toBe(100);
		expect(barWidthPercent(-5, 100)).toBe(0);
	});
	it("最大値が 0 以下なら 0", () => {
		expect(barWidthPercent(10, 0)).toBe(0);
		expect(barWidthPercent(10, -1)).toBe(0);
	});
});
