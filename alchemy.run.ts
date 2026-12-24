import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import { adopt } from "alchemy/AdoptPolicy";
import { retain } from "alchemy/RemovalPolicy";
import { Stack } from "alchemy/Stack";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";

const DKIM_CONTENT =
	'"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsxNQr9ePJ9W+JtzL5vofAkwm8ZO3nm3o/JFW6yDegYK3woKCGX9YpjGaVyoI7LoHOS9SnrjHNeUAg4nE8ghryvbMjHZCSimf6Gt00yWEhtVc6+RTmPUfyyzDEqaIhDg3rB821p49wuS05O9QFxXvM8GMPDTbZ1hNztTqDt1Y14tGgZTa0cM6+8HM2T0KwLGFx" "QHKOu0ICaFsPdff9BnlKSyxcv7EIErfUXtuXAKj+pLw37suzEbaYIab1/qj5aCIyAy1LiDwyKSzjj1EHNI3F9UjvHOcNWMabasg4yOcaupojTV9UGZOLgPvZ6uP2BWmnup3WIiEGbb1I7goexGMdwIDAQAB"';

const WORKER_CODE: Pick<
	Cloudflare.WorkerProps,
	"main" | "bundle" | "compatibility" | "assets"
> = {
	main: "./dist/ojoxux_com/index.js",
	bundle: false,
	compatibility: { date: "2025-01-05", flags: [] },
	assets: {
		directory: "./dist/client",
		notFoundHandling: "404-page",
		runWorkerFirst: ["/api/*"],
	},
};

export default Alchemy.Stack(
	"ojoxux-com",
	{
		providers: Cloudflare.providers(),
		state: Cloudflare.state(),
	},
	Effect.gen(function* () {
		const { stage } = yield* Stack;

		if (stage === "prod") {
			const zone = yield* Cloudflare.Zone.Zone("Zone", {
				name: "ojoxux.com",
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("MailA", {
				zoneId: zone.zoneId,
				name: "mail.ojoxux.com",
				type: "A",
				content: "157.120.209.13",
				proxied: true,
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("Mx", {
				zoneId: zone.zoneId,
				name: "ojoxux.com",
				type: "MX",
				content: "mail1040.onamae.ne.jp",
				priority: 10,
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("Dkim", {
				zoneId: zone.zoneId,
				name: "default._domainkey.ojoxux.com",
				type: "TXT",
				content: DKIM_CONTENT,
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("Spf", {
				zoneId: zone.zoneId,
				name: "ojoxux.com",
				type: "TXT",
				content: '"v=spf1 include:_spf.onamae.ne.jp ~all"',
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("Ns1", {
				zoneId: zone.zoneId,
				name: "ojoxux.com",
				type: "NS",
				content: "ns-rs1.gmoserver.jp",
			}).pipe(adopt(true));

			yield* Cloudflare.DNS.Record("Ns2", {
				zoneId: zone.zoneId,
				name: "ojoxux.com",
				type: "NS",
				content: "ns-rs2.gmoserver.jp",
			}).pipe(adopt(true));

			const db = yield* Cloudflare.D1.Database("ProdDb", {
				name: "ojoxux-com-prod-db",
			}).pipe(adopt(true), retain());

			const worker = yield* Cloudflare.Worker("ProdWorker", {
				...WORKER_CODE,
				name: "ojoxux-com",
				domain: {
					name: "ojoxux.com",
					aliases: ["www.ojoxux.com"],
				},
				env: {
					DB: db,
					WAKATIME_ACCESS_TOKEN: Config.Redacted("WAKATIME_ACCESS_TOKEN"),
				},
				observability: { enabled: true },
			});

			return { url: worker.url };
		}

		if (stage === "staging") {
			const db = yield* Cloudflare.D1.Database("StagingDb", {
				name: "ojoxux-com-staging-db",
			}).pipe(adopt(true), retain());

			const worker = yield* Cloudflare.Worker("StagingWorker", {
				...WORKER_CODE,
				name: "ojoxux-com-staging",
				domain: "staging.ojoxux.com",
				env: {
					DB: db,
					WAKATIME_MOCK: "1",
				},
				observability: { enabled: false },
			});

			return { url: worker.url };
		}

		return yield* Effect.die(new Error(`Unknown stage: ${stage}`));
	}),
);
