import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
	plugins: [
		cloudflare(
			command === "serve" ? { config: { vars: { WAKATIME_MOCK: "1" } } } : {},
		),
	],
}));
