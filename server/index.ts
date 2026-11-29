import { Hono } from "hono";
import { csrf } from "hono/csrf";
import type {
	BlogPost,
	VisitResult,
	WakaTimeActivity,
} from "#shared/api-schema.ts";
import { withCache } from "./cache.ts";
import { fetchLatestPosts } from "./posts.ts";
import { incrementVisitorCount } from "./visit.ts";
import {
	EMPTY_ACTIVITY,
	fetchWakaTimeActivity,
	MOCK_ACTIVITY,
} from "./wakatime.ts";

type Bindings = {
	DB: D1Database;
	ASSETS: Fetcher;
	WAKATIME_ACCESS_TOKEN?: string;
	WAKATIME_MOCK?: string;
};

const WAKATIME_TTL_SECONDS = 3600;
const POSTS_TTL_SECONDS = 1800;
const DEFAULT_POST_LIMIT = 5;
const MAX_POST_LIMIT = 10;

function parsePostLimit(raw: string | undefined): number {
	const limit = Number(raw ?? DEFAULT_POST_LIMIT);

	return Number.isInteger(limit) && limit >= 1 && limit <= MAX_POST_LIMIT
		? limit
		: DEFAULT_POST_LIMIT;
}

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/wakatime", async (c) => {
	if (c.env.WAKATIME_MOCK === "1") {
		return c.json<WakaTimeActivity>(MOCK_ACTIVITY);
	}

	const accessToken = c.env.WAKATIME_ACCESS_TOKEN;

	if (!accessToken) {
		console.error("Missing required Cloudflare secret: WAKATIME_ACCESS_TOKEN");
		return c.json<WakaTimeActivity>(EMPTY_ACTIVITY);
	}

	const activity = await withCache("wakatime", WAKATIME_TTL_SECONDS, () =>
		fetchWakaTimeActivity(accessToken),
	);

	return c.json<WakaTimeActivity>(activity ?? EMPTY_ACTIVITY);
});

app.get("/api/posts", async (c) => {
	const limit = parsePostLimit(c.req.query("limit"));
	const posts = await withCache(`posts:${limit}`, POSTS_TTL_SECONDS, () =>
		fetchLatestPosts(limit),
	);

	return c.json<BlogPost[]>(posts ?? []);
});

// 旧 Server Action と同じく、別オリジンからのフォーム互換 POST でカウントを増やせないようにする
app.post("/api/visit", csrf(), async (c) => {
	try {
		const count = await incrementVisitorCount(c.env.DB);
		return c.json<VisitResult>({ count });
	} catch (error) {
		console.error("Error incrementing visitor count:", error);
		return c.json({ error: "Failed to increment visitor count" }, 500);
	}
});

// run_worker_first は /api/* だけなので通常ここには来ないが、念のため静的アセットに流す
app.notFound((c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
