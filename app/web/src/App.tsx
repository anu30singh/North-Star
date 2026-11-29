import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Box,
  ChevronRight,
  CircleCheck,
  Clock3,
  Gauge,
  LayoutDashboard,
  ListFilter,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './App.css'

type Overview = {
  request_count: number
  error_count: number
  error_rate: number
  avg_latency: number
  p95_latency: number
}

type VolumePoint = {
  bucket: string
  request_count: number
  error_count: number
}

type Incident = {
  id: string
  title: string
  severity: string
  status: string
  service_name: string
  affected_route: string
  first_detected_at: string
  error_count: number
  error_rate: number
  p95_latency: number
  related_trace_ids: string[]
}

type Service = {
  service_name: string
  request_count: number
  error_count: number
  avg_latency: number
  last_seen: string
}

const API_URL = 'http://localhost:4000'

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(Math.round(value || 0))
}

function formatLatency(value: number) {
  return `${Math.round(value || 0)} ms`
}

function App() {
  const [activeNav, setActiveNav] = useState('Overview')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [volume, setVolume] = useState<VolumePoint[]>([])
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/api/v1/analytics/overview`).then((response) => response.json()),
      fetch(`${API_URL}/api/v1/analytics/requests`).then((response) => response.json()),
      fetch(`${API_URL}/api/v1/incidents`).then((response) => response.json()),
      fetch(`${API_URL}/api/v1/services`).then((response) => response.json()),
    ])
      .then(([overviewData, volumeData, incidentData, serviceData]) => {
        setOverview(overviewData)
        setVolume(volumeData)
        setIncidents(Array.isArray(incidentData) ? incidentData : [])
        setServices(Array.isArray(serviceData) ? serviceData : [])
      })
      .finally(() => setLoading(false))
  }, [])

  const chartData = useMemo(
    () =>
      volume.map((point) => ({
        time: new Date(point.bucket).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        requests: Number(point.request_count),
        errors: Number(point.error_count),
      })),
    [volume],
  )

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Services', icon: Server },
    { label: 'Analytics', icon: Activity },
    { label: 'Incidents', icon: AlertTriangle, badge: incidents.length },
  ]

  async function updateIncidentStatus(id: string, status: 'acknowledged' | 'resolved') {
    await fetch(`${API_URL}/api/v1/incidents/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const response = await fetch(`${API_URL}/api/v1/incidents`)
    const incidentData = await response.json()
    setIncidents(Array.isArray(incidentData) ? incidentData : [])
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </div>
          <span>NorthStar</span>
        </div>

        <nav className="primary-nav" aria-label="Main navigation">
          <p className="nav-label">Workspace</p>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                className={activeNav === item.label ? 'nav-item active' : 'nav-item'}
                key={item.label}
                onClick={() => setActiveNav(item.label)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge ? <strong className="nav-badge">{item.badge}</strong> : null}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item">
            <Settings size={18} />
            <span>Settings</span>
          </button>
          <div className="operator">
            <div className="operator-avatar">AK</div>
            <div>
              <strong>Anush Kumar</strong>
              <span>Platform team</span>
            </div>
            <ChevronRight size={16} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="search-box">
            <Search size={17} />
            <input aria-label="Search" placeholder="Search services, traces, incidents..." />
            <kbd>⌘ K</kbd>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Notifications">
              <Bell size={18} />
              <span className="notification-dot" />
            </button>
            <div className="live-status">
              <span />
              Live
            </div>
          </div>
        </header>

        <div className="page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">Production environment</p>
              <h1>{activeNav}</h1>
            </div>
            <div className="heading-actions">
              <button className="secondary-button">
                <Clock3 size={16} />
                Last 24 hours
              </button>
              <button className="primary-button">
                <ListFilter size={16} />
                Filters
              </button>
            </div>
          </div>

          {loading ? (
            <div className="loading-card">Loading telemetry…</div>
          ) : activeNav === 'Services' ? (
            <>
              <section className="metric-grid">
                <article className="metric-card">
                  <div className="metric-icon blue"><Server size={18} /></div>
                  <div className="metric-label">Detected services</div>
                  <div className="metric-value">{services.length}</div>
                  <div className="metric-footer positive"><span className="status-dot" /> Reporting telemetry</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon green"><CircleCheck size={18} /></div>
                  <div className="metric-label">Healthy services</div>
                  <div className="metric-value">{services.length}</div>
                  <div className="metric-footer neutral">Based on current telemetry</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon red"><AlertTriangle size={18} /></div>
                  <div className="metric-label">Open incidents</div>
                  <div className="metric-value">{incidents.length}</div>
                  <div className="metric-footer warning">Needs investigation</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon amber"><Gauge size={18} /></div>
                  <div className="metric-label">Average latency</div>
                  <div className="metric-value">{formatLatency(overview?.avg_latency ?? 0)}</div>
                  <div className="metric-footer neutral">Across all services</div>
                </article>
              </section>
              <section className="panel service-panel">
                <div className="panel-header">
                  <div><p className="panel-kicker">Inventory</p><h2>Detected services</h2></div>
                </div>
                <div className="service-table">
                  <div className="table-head"><span>Service</span><span>Requests</span><span>Errors</span><span>Average latency</span><span>Status</span></div>
                  {services.length ? services.map((service) => (
                    <div className="table-row" key={service.service_name}>
                      <span className="service-name"><i /> {service.service_name}</span>
                      <span>{formatNumber(service.request_count)}</span>
                      <span>{formatNumber(service.error_count)}</span>
                      <span>{formatLatency(service.avg_latency)}</span>
                      <span><b className="health-pill">{service.error_count ? 'Degraded' : 'Healthy'}</b></span>
                    </div>
                  )) : (
                    <div className="table-empty">No services have reported telemetry yet.</div>
                  )}
                </div>
              </section>
            </>
          ) : activeNav === 'Analytics' ? (
            <>
              <section className="metric-grid">
                <article className="metric-card">
                  <div className="metric-icon blue"><Activity size={18} /></div>
                  <div className="metric-label">Total requests</div>
                  <div className="metric-value">{formatNumber(overview?.request_count ?? 0)}</div>
                  <div className="metric-footer neutral">Selected time range</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon red"><ShieldCheck size={18} /></div>
                  <div className="metric-label">Failed requests</div>
                  <div className="metric-value">{formatNumber(overview?.error_count ?? 0)}</div>
                  <div className="metric-footer warning">{(overview?.error_rate ?? 0).toFixed(1)}% error rate</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon amber"><Gauge size={18} /></div>
                  <div className="metric-label">P95 latency</div>
                  <div className="metric-value">{formatLatency(overview?.p95_latency ?? 0)}</div>
                  <div className="metric-footer neutral">95th percentile</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon green"><Clock3 size={18} /></div>
                  <div className="metric-label">Mean latency</div>
                  <div className="metric-value">{formatLatency(overview?.avg_latency ?? 0)}</div>
                  <div className="metric-footer neutral">All HTTP requests</div>
                </article>
              </section>
              <section className="panel traffic-panel analytics-panel">
                <div className="panel-header">
                  <div><p className="panel-kicker">Traffic analysis</p><h2>Requests and errors over time</h2></div>
                </div>
                <div className="chart-legend"><span><i className="legend-dot requests" /> Requests</span><span><i className="legend-dot errors" /> Errors</span></div>
                <div className="chart-wrap">
                  {chartData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 4, left: -22, bottom: 0 }}>
                        <defs><linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7c6df2" stopOpacity={0.28} /><stop offset="100%" stopColor="#7c6df2" stopOpacity={0} /></linearGradient></defs>
                        <CartesianGrid stroke="#edf0f5" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#9aa1b1', fontSize: 12 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9aa1b1', fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e9ecf2' }} />
                        <Area type="monotone" dataKey="requests" stroke="#7c6df2" strokeWidth={2.5} fill="url(#analyticsFill)" />
                        <Area type="monotone" dataKey="errors" stroke="#ef6a72" strokeWidth={2} fill="transparent" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : <div className="empty-chart"><Activity size={28} /><span>No telemetry received yet</span></div>}
                </div>
              </section>
            </>
          ) : activeNav === 'Incidents' ? (
            <section className="panel incident-page">
              <div className="panel-header">
                <div><p className="panel-kicker">Investigation queue</p><h2>Active incidents</h2></div>
                <span className="incident-count">{incidents.length} open</span>
              </div>
              {incidents.length ? (
                <div className="incident-table">
                  {incidents.map((incident) => (
                    <article className="incident-card" key={incident.id}>
                      <div className={`severity-bar ${incident.severity}`} />
                      <div className="incident-main">
                        <div className="incident-title-line">
                          <h3>{incident.title}</h3>
                          <span className={`severity-pill ${incident.severity}`}>{incident.severity}</span>
                        </div>
                        <p>{incident.service_name} · {incident.affected_route}</p>
                        <div className="incident-evidence">
                          <span><strong>{formatNumber(incident.error_count)}</strong> errors</span>
                          <span><strong>{incident.error_rate.toFixed(1)}%</strong> error rate</span>
                          <span><strong>{formatLatency(incident.p95_latency)}</strong> P95</span>
                        </div>
                      </div>
                      <div className="incident-actions">
                        {incident.status === 'open' && <button onClick={() => updateIncidentStatus(incident.id, 'acknowledged')}>Acknowledge</button>}
                        <button className="resolve-button" onClick={() => updateIncidentStatus(incident.id, 'resolved')}>Resolve</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-incidents">
                  <div className="success-ring"><CircleCheck size={22} /></div>
                  <strong>No active incidents</strong>
                  <span>Your services are operating normally.</span>
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="metric-grid">
                <article className="metric-card">
                  <div className="metric-icon blue"><Box size={18} /></div>
                  <div className="metric-label">Request volume</div>
                  <div className="metric-value">{formatNumber(overview?.request_count ?? 0)}</div>
                  <div className="metric-footer positive"><ArrowUpRight size={14} /> 12.4% <span>vs previous</span></div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon red"><ShieldCheck size={18} /></div>
                  <div className="metric-label">Error rate</div>
                  <div className="metric-value">{(overview?.error_rate ?? 0).toFixed(1)}%</div>
                  <div className="metric-footer warning"><ArrowUpRight size={14} /> {formatNumber(overview?.error_count ?? 0)} errors</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon amber"><Gauge size={18} /></div>
                  <div className="metric-label">P95 latency</div>
                  <div className="metric-value">{formatLatency(overview?.p95_latency ?? 0)}</div>
                  <div className="metric-footer neutral">Average {formatLatency(overview?.avg_latency ?? 0)}</div>
                </article>
                <article className="metric-card">
                  <div className="metric-icon green"><CircleCheck size={18} /></div>
                  <div className="metric-label">Active services</div>
                  <div className="metric-value">3</div>
                  <div className="metric-footer positive"><span className="status-dot" /> All systems reporting</div>
                </article>
              </section>

              <section className="content-grid">
                <article className="panel traffic-panel">
                  <div className="panel-header">
                    <div>
                      <p className="panel-kicker">Service traffic</p>
                      <h2>Request volume</h2>
                    </div>
                    <button className="panel-menu">•••</button>
                  </div>
                  <div className="chart-legend">
                    <span><i className="legend-dot requests" /> Requests</span>
                    <span><i className="legend-dot errors" /> Errors</span>
                  </div>
                  <div className="chart-wrap">
                    {chartData.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 10, right: 4, left: -22, bottom: 0 }}>
                          <defs>
                            <linearGradient id="requestFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#7c6df2" stopOpacity={0.28} />
                              <stop offset="100%" stopColor="#7c6df2" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#edf0f5" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#9aa1b1', fontSize: 12 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9aa1b1', fontSize: 12 }} />
                          <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e9ecf2', boxShadow: '0 12px 30px rgba(21, 28, 51, .10)' }} />
                          <Area type="monotone" dataKey="requests" stroke="#7c6df2" strokeWidth={2.5} fill="url(#requestFill)" />
                          <Area type="monotone" dataKey="errors" stroke="#ef6a72" strokeWidth={2} fill="transparent" />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="empty-chart">
                        <Activity size={28} />
                        <span>No telemetry received yet</span>
                      </div>
                    )}
                  </div>
                </article>

                <article className="panel incidents-panel">
                  <div className="panel-header">
                    <div>
                      <p className="panel-kicker">Needs attention</p>
                      <h2>Active incidents</h2>
                    </div>
                    <button className="view-all" onClick={() => setActiveNav('Incidents')}>View all</button>
                  </div>
                  <div className="incident-list">
                    {incidents.length ? (
                      incidents.slice(0, 4).map((incident) => (
                        <button className="incident-row" key={incident.id}>
                          <div className={`severity-bar ${incident.severity}`} />
                          <div className="incident-info">
                            <strong>{incident.title}</strong>
                            <span>{incident.service_name} · {incident.affected_route}</span>
                          </div>
                          <div className="incident-meta">
                            <span className={`status-pill ${incident.status}`}>{incident.status}</span>
                            <ChevronRight size={16} />
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="empty-incidents">
                        <div className="success-ring"><CircleCheck size={22} /></div>
                        <strong>No active incidents</strong>
                        <span>Your services are operating normally.</span>
                      </div>
                    )}
                  </div>
                </article>
              </section>

              <section className="panel service-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-kicker">Environment</p>
                    <h2>Service health</h2>
                  </div>
                  <button className="view-all">View details</button>
                </div>
                <div className="service-table">
                  <div className="table-head">
                    <span>Service</span><span>Requests</span><span>Error rate</span><span>P95 latency</span><span>Status</span>
                  </div>
                  {[
                    ['demo-service', overview?.request_count ?? 0, overview?.error_rate ?? 0, overview?.p95_latency ?? 0],
                  ].map(([name, requests, errors, latency]) => (
                    <div className="table-row" key={String(name)}>
                      <span className="service-name"><i /> {name}</span>
                      <span>{formatNumber(Number(requests))}</span>
                      <span>{Number(errors).toFixed(1)}%</span>
                      <span>{formatLatency(Number(latency))}</span>
                      <span><b className="health-pill">Healthy</b></span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
