import path from "node:path";
import fs from "node:fs";
import duckdb from "duckdb";
import type { RequestEvent } from "../types/telemetry";

const dataDirectory = process.env.DATA_DIR
	? path.resolve(process.env.DATA_DIR)
	: path.resolve(process.cwd(), "..", "..", "data");
fs.mkdirSync(dataDirectory, { recursive: true });

const databasePath = path.join(dataDirectory, "northstar-v2.duckdb");
const database = new duckdb.Database(databasePath);
const connection = database.connect();

function run(sql: string, params: unknown[] = []): Promise<void> {
	return new Promise((resolve, reject) => {
		connection.run(sql, ...params, (error: Error | null) => {
			if (error) reject(error);
			else resolve();
		});
	});
}

function all<T>(sql: string, params: unknown[] = []): Promise<T[]> {
	return new Promise((resolve, reject) => {
		connection.all(sql, ...params, (error: Error | null, rows: T[]) => {
			if (error) reject(error);
			else resolve(rows);
		});
	});
}

export async function initializeDatabase(): Promise<void> {
	await run(`
		CREATE TABLE IF NOT EXISTS request_events (
			id INTEGER,
			timestamp TIMESTAMP,
			service_name VARCHAR,
			route VARCHAR,
			method VARCHAR,
			status_code INTEGER,
			duration_ms DOUBLE,
			trace_id VARCHAR
		)
	`);

	await run(`
		CREATE SEQUENCE IF NOT EXISTS request_event_id_seq
	`);

	await run(`
		CREATE TABLE IF NOT EXISTS incidents (
			id VARCHAR PRIMARY KEY,
			title VARCHAR,
			severity VARCHAR,
			status VARCHAR,
			service_name VARCHAR,
			affected_route VARCHAR,
			first_detected_at TIMESTAMP,
			last_observed_at TIMESTAMP,
			error_count INTEGER,
			error_rate DOUBLE,
			p95_latency DOUBLE,
			related_trace_ids VARCHAR
		)
	`);
}

export async function insertRequestEvents(events: RequestEvent[]): Promise<void> {
	for (const event of events) {
		await run(
			`INSERT INTO request_events
				(id, timestamp, service_name, route, method, status_code, duration_ms, trace_id)
			 VALUES (nextval('request_event_id_seq'), ?, ?, ?, ?, ?, ?, ?)`,
			[
				event.timestamp,
				event.serviceName,
				event.route,
				event.method,
				event.statusCode,
				event.durationMs,
				event.traceId,
			],
		);
	}
}

export async function getServices() {
	return all<{
		service_name: string;
		request_count: number;
		error_count: number;
		avg_latency: number;
		last_seen: Date;
	}>(`
		SELECT service_name,
			count(*)::INTEGER AS request_count,
			count(*) FILTER (WHERE status_code >= 400)::INTEGER AS error_count,
			avg(duration_ms) AS avg_latency,
			max(timestamp) AS last_seen
		FROM request_events
		GROUP BY service_name
		ORDER BY request_count DESC
	`);
}

export async function getOverview() {
	const rows = await all<{
		request_count: number;
		error_count: number;
		error_rate: number;
		avg_latency: number;
		p95_latency: number;
	}>(`
		SELECT
			count(*)::INTEGER AS request_count,
			count(*) FILTER (WHERE status_code >= 400)::INTEGER AS error_count,
			100.0 * count(*) FILTER (WHERE status_code >= 400) / NULLIF(count(*), 0) AS error_rate,
			avg(duration_ms) AS avg_latency,
			quantile_cont(duration_ms, 0.95) AS p95_latency
		FROM request_events
	`);

	return rows[0] ?? {
		request_count: 0,
		error_count: 0,
		error_rate: 0,
		avg_latency: 0,
		p95_latency: 0,
	};
}

export async function getRequestVolume() {
	return all<{ bucket: Date; request_count: number; error_count: number }>(`
		SELECT
			time_bucket(INTERVAL '5 minutes', timestamp) AS bucket,
			count(*)::INTEGER AS request_count,
			count(*) FILTER (WHERE status_code >= 400)::INTEGER AS error_count
		FROM request_events
		GROUP BY bucket
		ORDER BY bucket
	`);
}

export async function getServiceMetrics(serviceName: string) {
	const rows = await all<{
		request_count: number;
		error_count: number;
		error_rate: number;
		avg_latency: number;
		p50_latency: number;
		p95_latency: number;
		p99_latency: number;
	}>(`
		SELECT
			count(*)::INTEGER AS request_count,
			count(*) FILTER (WHERE status_code >= 400)::INTEGER AS error_count,
			100.0 * count(*) FILTER (WHERE status_code >= 400) / NULLIF(count(*), 0) AS error_rate,
			avg(duration_ms) AS avg_latency,
			quantile_cont(duration_ms, 0.50) AS p50_latency,
			quantile_cont(duration_ms, 0.95) AS p95_latency,
			quantile_cont(duration_ms, 0.99) AS p99_latency
		FROM request_events
		WHERE service_name = ?
	`, [serviceName]);

	return rows[0] ?? null;
}

export async function getRouteMetrics(serviceName: string) {
	return all<{
		route: string;
		method: string;
		request_count: number;
		error_count: number;
		error_rate: number;
		p95_latency: number;
	}>(`
		SELECT
			route,
			method,
			count(*)::INTEGER AS request_count,
			count(*) FILTER (WHERE status_code >= 400)::INTEGER AS error_count,
			100.0 * count(*) FILTER (WHERE status_code >= 400) / NULLIF(count(*), 0) AS error_rate,
			quantile_cont(duration_ms, 0.95) AS p95_latency
		FROM request_events
		WHERE service_name = ?
		GROUP BY route, method
		ORDER BY error_count DESC, p95_latency DESC
	`, [serviceName]);
}

export async function getIncidentByRoute(
	serviceName: string,
	route: string,
) {
	return all<{ id: string }>(`
		SELECT id FROM incidents
		WHERE service_name = ? AND affected_route = ? AND status != 'resolved'
		LIMIT 1
	`, [serviceName, route]);
}

export async function insertIncident(incident: {
	id: string;
	title: string;
	severity: string;
	serviceName: string;
	route: string;
	errorCount: number;
	errorRate: number;
	p95Latency: number;
	traceIds: string[];
}): Promise<void> {
	await run(`
		INSERT INTO incidents
			(id, title, severity, status, service_name, affected_route,
			 first_detected_at, last_observed_at, error_count, error_rate,
			 p95_latency, related_trace_ids)
		VALUES (?, ?, ?, 'open', ?, ?, current_timestamp, current_timestamp,
			?, ?, ?, ?)
	`, [
		incident.id,
		incident.title,
		incident.severity,
		incident.serviceName,
		incident.route,
		incident.errorCount,
		incident.errorRate,
		incident.p95Latency,
		incident.traceIds.join(","),
	]);
}

export async function updateIncidentStatus(id: string, status: string) {
	await run(
		`UPDATE incidents SET status = ?, last_observed_at = current_timestamp WHERE id = ?`,
		[status, id],
	);
}

export async function getIncidents() {
	return all<Record<string, unknown>>(`
		SELECT * FROM incidents
		WHERE status != 'resolved'
		ORDER BY first_detected_at DESC
	`);
}

export async function getIncident(id: string) {
	const rows = await all<Record<string, unknown>>(
		`SELECT * FROM incidents WHERE id = ?`,
		[id],
	);
	return rows[0] ?? null;
}

export async function getTrace(traceId: string) {
	return all<Record<string, unknown>>(`
		SELECT * FROM request_events
		WHERE trace_id = ?
		ORDER BY timestamp DESC
	`, [traceId]);
}
