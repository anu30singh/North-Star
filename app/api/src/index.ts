import express from "express";
import crypto from "node:crypto";
import type { RequestHandler } from "express";
import {
	createLocalAccount,
	createLocalSession,
	deleteLocalSession,
	getLocalSessionUser,
	LocalAccountExistsError,
	normalizeEmail,
	verifyLocalCredentials,
} from "./auth/localAuth";
import { parseRequestEvents } from "./telemetry/parse";
import {
	getOverview,
	getServices,
	getRequestVolume,
	getLocalUser,
	getServiceMetrics,
	getRouteMetrics,
	initializeDatabase,
	insertRequestEvents,
	getIncidentByRoute,
	insertIncident,
	getIncidents,
	getIncident,
	updateIncidentStatus,
	getTrace,
} from "./db/duckdb";

const app = express();
const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST || "127.0.0.1";
const sessionCookieName = "northstar_session";
const sessionMaxAgeSeconds = 24 * 60 * 60;

app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
	const origin = req.headers.origin;
	if (
		origin === "http://localhost:5173" ||
		origin === "http://127.0.0.1:5173"
	) {
		res.header("Access-Control-Allow-Origin", origin);
	}
	res.header("Access-Control-Allow-Credentials", "true");
	res.header("Access-Control-Allow-Headers", "Content-Type");
	res.header("Access-Control-Allow-Methods", "GET,PATCH,POST,OPTIONS");
	res.header("Vary", "Origin");
	if (req.method === "OPTIONS") {
		return res.sendStatus(204);
	}
	next();
});

function getSessionToken(cookieHeader: string | undefined): string | undefined {
	if (!cookieHeader) return undefined;

	const cookie = cookieHeader
		.split(";")
		.map((part) => part.trim())
		.find((part) => part.startsWith(`${sessionCookieName}=`));

	const token = cookie?.slice(sessionCookieName.length + 1);
	return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

function setSessionCookie(res: express.Response, token: string): void {
	const secureAttribute =
		process.env.NODE_ENV === "production" ? "; Secure" : "";
	res.setHeader(
		"Set-Cookie",
		`${sessionCookieName}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${sessionMaxAgeSeconds}${secureAttribute}`,
	);
}

function clearSessionCookie(res: express.Response): void {
	res.setHeader(
		"Set-Cookie",
		`${sessionCookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
	);
}

const requireAuthentication: RequestHandler = async (req, res, next) => {
	const token = getSessionToken(req.headers.cookie);
	if (!token || !(await getLocalSessionUser(token))) {
		clearSessionCookie(res);
		res.status(401).json({ error: "Authentication required" });
		return;
	}
	next();
};

app.get("/health", (_req, res) => {
	res.json({
		status: "ok",
		service: "northstar-api",
	});
});

app.get("/api/v1/auth/setup", async (_req, res) => {
	res.setHeader("Cache-Control", "no-store");
	res.json({ setupRequired: !(await getLocalUser()) });
});

app.post("/api/v1/auth/register", async (req, res) => {
	const { name, email, password } = req.body ?? {};
	if (
		typeof name !== "string" ||
		typeof email !== "string" ||
		typeof password !== "string"
	) {
		return res.status(400).json({ error: "Name, email, and password are required" });
	}

	const trimmedName = name.trim();
	const normalizedEmail = normalizeEmail(email);
	if (!trimmedName || trimmedName.length > 80) {
		return res.status(400).json({ error: "Name must be between 1 and 80 characters" });
	}
	if (
		normalizedEmail.length > 254 ||
		!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
	) {
		return res.status(400).json({ error: "Enter a valid email address" });
	}
	if (password.length < 12 || Buffer.byteLength(password, "utf8") > 128) {
		return res.status(400).json({
			error: "Password must be at least 12 characters and no more than 128 bytes",
		});
	}

	try {
		const user = await createLocalAccount(trimmedName, normalizedEmail, password);
		const session = await createLocalSession();
		setSessionCookie(res, session.token);
		res.setHeader("Cache-Control", "no-store");
		return res.status(201).json({ user });
	} catch (error) {
		if (error instanceof LocalAccountExistsError) {
			return res.status(409).json({ error: "A local account already exists" });
		}
		throw error;
	}
});

app.post("/api/v1/auth/login", async (req, res) => {
	const { email, password } = req.body ?? {};
	if (typeof email !== "string" || typeof password !== "string") {
		return res.status(400).json({ error: "Email and password are required" });
	}

	const user = await verifyLocalCredentials(email, password);
	if (!user) {
		return res.status(401).json({ error: "Invalid email or password" });
	}

	const session = await createLocalSession();
	setSessionCookie(res, session.token);
	res.setHeader("Cache-Control", "no-store");
	res.json({ user });
});

app.get("/api/v1/auth/me", async (req, res) => {
	const token = getSessionToken(req.headers.cookie);
	const user = token ? await getLocalSessionUser(token) : null;
	if (!user) {
		clearSessionCookie(res);
		return res.status(401).json({ error: "Authentication required" });
	}

	res.setHeader("Cache-Control", "no-store");
	res.json({ user });
});

app.post("/api/v1/auth/logout", async (req, res) => {
	const token = getSessionToken(req.headers.cookie);
	if (token) {
		await deleteLocalSession(token);
	}
	clearSessionCookie(res);
	res.status(204).end();
});

app.post("/v1/telemetry", requireAuthentication, (req, res) => {
	console.log("Received telemetry:", req.body);

	res.status(202).json({
		accepted: true,
	});
});

app.post("/v1/traces", (req, res) => {
	(async () => {
		const events = parseRequestEvents(req.body);

		if (events.length === 0) {
			return res.status(400).json({
				error: "Could not parse HTTP server spans",
			});
		}

		await insertRequestEvents(events);
		await detectIncidents(events);

		console.log(`NorthStar accepted ${events.length} request event(s)`);
		return res.status(200).json({ accepted: events.length });
	})().catch((error) => {
		console.error("Telemetry ingestion failed:", error);
		res.status(500).json({ error: "Could not store telemetry" });
	});
});

app.use("/api/v1", requireAuthentication);

function getRangeHours(req: express.Request): number {
	const value = Number(req.query.rangeHours);
	return [1, 24, 168].includes(value) ? value : 24;
}

app.get("/api/v1/analytics/overview", async (req, res) => {
	res.json(await getOverview(getRangeHours(req)));
});

app.get("/api/v1/analytics/requests", async (req, res) => {
	res.json(await getRequestVolume(getRangeHours(req)));
});

app.get("/api/v1/services", async (req, res) => {
	res.json(await getServices(getRangeHours(req)));
});

app.get("/api/v1/services/:serviceName/metrics", async (req, res) => {
	const metrics = await getServiceMetrics(req.params.serviceName);
	if (!metrics) return res.status(404).json({ error: "Service not found" });

	const routes = await getRouteMetrics(req.params.serviceName);
	res.json({ serviceName: req.params.serviceName, metrics, routes });
});

app.get("/api/v1/incidents", async (req, res) => {
	res.json(await getIncidents(getRangeHours(req)));
});

app.get("/api/v1/incidents/:id", async (req, res) => {
	const incident = await getIncident(req.params.id);
	if (!incident) return res.status(404).json({ error: "Incident not found" });
	res.json(incident);
});

app.patch("/api/v1/incidents/:id/status", async (req, res) => {
	const status = req.body.status;
	if (!["open", "acknowledged", "resolved"].includes(status)) {
		return res.status(400).json({ error: "Invalid incident status" });
	}

	await updateIncidentStatus(req.params.id, status);
	res.json({ id: req.params.id, status });
});

app.get("/api/v1/incidents/:id/evidence", async (req, res) => {
	const incident = await getIncident(req.params.id);
	if (!incident) return res.status(404).json({ error: "Incident not found" });
	res.json({ incident, traces: incident.related_trace_ids ?? [] });
});

app.get("/api/v1/traces/:traceId", async (req, res) => {
	res.json(await getTrace(req.params.traceId));
});

async function detectIncidents(events: Awaited<ReturnType<typeof parseRequestEvents>>) {
	const routes = new Map<string, typeof events>();

	for (const event of events) {
		const key = `${event.serviceName}:${event.route}`;
		routes.set(key, [...(routes.get(key) ?? []), event]);
	}

	for (const routeEvents of routes.values()) {
		const errorEvents = routeEvents.filter((event) => event.statusCode >= 400);
		if (errorEvents.length < 3) continue;

		const errorRate = 100 * errorEvents.length / routeEvents.length;
		const durations = routeEvents.map((event) => event.durationMs).sort((a, b) => a - b);
		const p95Index = Math.max(0, Math.ceil(durations.length * 0.95) - 1);
		const p95Latency = durations[p95Index] ?? 0;

		const serviceName = routeEvents[0].serviceName;
		const route = routeEvents[0].route;
		const existing = await getIncidentByRoute(serviceName, route);
		if (existing.length > 0) continue;

		if (errorRate >= 5 || p95Latency >= 1000) {
			await insertIncident({
				id: crypto.randomUUID(),
				title:
					errorRate >= 5
						? `Elevated error rate on ${route}`
						: `High latency on ${route}`,
				severity: errorRate >= 20 || p95Latency >= 3000 ? "critical" : "high",
				serviceName,
				route,
				errorCount: errorEvents.length,
				errorRate,
				p95Latency,
				traceIds: errorEvents.map((event) => event.traceId),
			});
		}
	}
}

initializeDatabase()
	.then(() => {
		app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
			console.error("API request failed:", error);
			res.status(500).json({ error: "Internal server error" });
		});
		app.listen(port, host, () => {
			console.log(`NorthStar API listening on http://${host}:${port}`);
		});
	})
	.catch((error) => {
		console.error("Failed to initialize DuckDB:", error);
		process.exit(1);
	});