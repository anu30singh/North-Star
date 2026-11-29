import express from "express";
import crypto from "node:crypto";
import { parseRequestEvents } from "./telemetry/parse";
import {
	getOverview,
	getServices,
	getRequestVolume,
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
const port = process.env.PORT || 4000;

app.use(express.json());
app.use((_req, res, next) => {
	res.header("Access-Control-Allow-Origin", "http://localhost:5173");
	res.header("Access-Control-Allow-Headers", "Content-Type");
	res.header("Access-Control-Allow-Methods", "GET,PATCH,POST,OPTIONS");
	next();
});

app.get("/health", (_req, res) => {
	res.json({
		status: "ok",
		service: "northstar-api",
	});
});

app.post("/v1/telemetry", (req, res) => {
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

app.get("/api/v1/analytics/overview", async (_req, res) => {
	res.json(await getOverview());
});

app.get("/api/v1/analytics/requests", async (_req, res) => {
	res.json(await getRequestVolume());
});

app.get("/api/v1/services", async (_req, res) => {
	res.json(await getServices());
});

app.get("/api/v1/services/:serviceName/metrics", async (req, res) => {
	const metrics = await getServiceMetrics(req.params.serviceName);
	if (!metrics) return res.status(404).json({ error: "Service not found" });

	const routes = await getRouteMetrics(req.params.serviceName);
	res.json({ serviceName: req.params.serviceName, metrics, routes });
});

app.get("/api/v1/incidents", async (_req, res) => {
	res.json(await getIncidents());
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
		app.listen(port, () => {
			console.log(`NorthStar API listening on port ${port}`);
		});
	})
	.catch((error) => {
		console.error("Failed to initialize DuckDB:", error);
		process.exit(1);
	});