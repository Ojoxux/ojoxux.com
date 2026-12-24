/** 最大値に対する割合をバー幅のパーセントに変換する。結果は 0..100 に収める */
export const barWidthPercent = (percent: number, maxPercent: number): number =>
	maxPercent <= 0
		? 0
		: Math.max(0, Math.min(100, (percent / maxPercent) * 100));
