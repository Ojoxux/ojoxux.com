import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		// 環境は CLOUDFLARE_ENV で切り替える（未指定 = production）
		cloudflare(),
	],
});
