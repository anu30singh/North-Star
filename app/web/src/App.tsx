import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Box,
  ChevronRight,
  CircleCheck,
  Clock3,
  Gauge,
  LayoutDashboard,
  ListFilter,
  LockKeyhole,
  LogOut,
  Mail,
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

type AuthUser = {
  id: number
  name: string
  email: string
}

const API_URL = 'http://localhost:4000'

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(Math.round(value || 0))
}

function formatLatency(value: number) {
  return `${Math.round(value || 0)} ms`
}

function LandingPage({
  onOpenDashboard,
  isAccessing,
  accessError,
}: {
  onOpenDashboard: () => void
  isAccessing: boolean
  accessError: string
}) {
  return (
    <main className="landing-page">
      <div className="landing-aurora landing-aurora-one" />
      <div className="landing-aurora landing-aurora-two" />

      <header className="landing-header">
        <a className="landing-brand" href="#" aria-label="NorthStar home">
          <span className="landing-brand-mark"><Zap size={18} fill="currentColor" /></span>
          <span>northstar<span className="brand-period">.</span></span>
        </a>
        <nav className="landing-nav" aria-label="Landing page navigation">
          <a href="#product">Product</a>
          <a href="#workflow">How it works</a>
          <a href="#principles">Our approach</a>
        </nav>
        <button className="landing-header-cta" onClick={onOpenDashboard} disabled={isAccessing}>
          Sign in <ArrowUpRight size={15} />
        </button>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span /> OBSERVABILITY, BUILT FOR INVESTIGATION</div>
          <h1>Find the signal<br />in the <span>noise.</span></h1>
          <p className="landing-lede">
            When production gets unpredictable, NorthStar helps you see what
            changed, where it hurts, and which traces to follow.
          </p>
          <div className="landing-actions">
            <button className="landing-primary" onClick={onOpenDashboard} disabled={isAccessing}>
              {isAccessing ? 'Checking workspace…' : 'Get started'} <ArrowRight size={17} />
            </button>
            <a className="landing-secondary" href="#workflow">
              See how it works <span>↓</span>
            </a>
          </div>
          <div className="landing-promise">
            <ShieldCheck size={16} />
            <span>Local-first. OpenTelemetry-native. Evidence over guesswork.</span>
          </div>
          {accessError && <p className="landing-access-error" role="alert">{accessError}</p>}
        </div>

        <div className="landing-preview-wrap">
          <div className="preview-orbit preview-orbit-large" />
          <div className="preview-orbit preview-orbit-small" />
          <div className="landing-preview">
            <div className="preview-topbar">
              <div className="preview-brand">
                <span className="preview-brand-mark"><Zap size={12} fill="currentColor" /></span>
                northstar
              </div>
              <span className="preview-environment"><i /> production</span>
              <span className="preview-live"><i /> LIVE</span>
            </div>
            <div className="preview-content">
              <div className="preview-heading">
                <div>
                  <span className="preview-kicker">INVESTIGATION PREVIEW</span>
                  <h2>Payment latency spike</h2>
                </div>
                <span className="preview-severity">HIGH</span>
              </div>
              <div className="preview-route"><Server size={13} /> checkout-api <span>/payments</span></div>
              <div className="preview-metrics">
                <div><span>Error rate</span><strong className="preview-red">12.8%</strong><small>above 5% threshold</small></div>
                <div><span>P95 latency</span><strong>1.24<span className="preview-unit">s</span></strong><small>+640 ms from baseline</small></div>
              </div>
              <div className="preview-chart">
                <div className="preview-chart-label"><span>Request health</span><span>Last 30 min</span></div>
                <svg viewBox="0 0 440 96" role="img" aria-label="Illustrative request health chart">
                  <defs>
                    <linearGradient id="previewArea" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#9b8cff" stopOpacity=".32" />
                      <stop offset="100%" stopColor="#9b8cff" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path className="preview-grid-line" d="M0 20H440M0 48H440M0 76H440" />
                  <path className="preview-area" d="M0 65 C28 62 35 58 58 60 S95 56 116 58 S145 54 168 57 S196 48 218 51 S246 45 270 49 S302 43 320 46 S342 30 360 35 S383 18 400 28 S424 15 440 10 V96 H0Z" />
                  <path className="preview-line" d="M0 65 C28 62 35 58 58 60 S95 56 116 58 S145 54 168 57 S196 48 218 51 S246 45 270 49 S302 43 320 46 S342 30 360 35 S383 18 400 28 S424 15 440 10" />
                  <path className="preview-error-line" d="M0 82 C45 82 68 80 110 83 S165 80 204 81 S264 80 305 81 S348 76 370 79 S410 70 440 73" />
                  <circle cx="400" cy="28" r="4" className="preview-point" />
                </svg>
                <div className="preview-axis"><span>10:00</span><span>10:10</span><span>10:20</span><span>10:30</span></div>
              </div>
              <div className="preview-evidence">
                <div className="preview-evidence-icon"><Activity size={15} /></div>
                <div><strong>Trace evidence ready</strong><span>8 requests linked to this incident</span></div>
                <ArrowRight size={15} />
              </div>
            </div>
            <div className="preview-footnote">Illustrative interface · sample values</div>
          </div>
          <div className="preview-float-chip"><span><i /></span> Signal detected <strong>just now</strong></div>
        </div>
      </section>

      <section className="landing-proof" aria-label="NorthStar principles">
        <span>BUILT ON OPEN STANDARDS</span>
        <div><Activity size={16} /> OpenTelemetry</div>
        <div><Gauge size={16} /> Actionable signals</div>
        <div><ShieldCheck size={16} /> Your data, your environment</div>
      </section>

      <section className="landing-section" id="product">
        <div className="landing-section-heading">
          <span className="section-overline">FROM TELEMETRY TO CLARITY</span>
          <h2>Less hunting. More understanding.</h2>
          <p>NorthStar brings the evidence you need into one focused investigation workflow.</p>
        </div>
        <div className="landing-feature-grid">
          <article className="landing-feature">
            <div className="feature-icon feature-purple"><Activity size={20} /></div>
            <span className="feature-number">01 / OBSERVE</span>
            <h3>See service health at a glance</h3>
            <p>Turn incoming HTTP spans into request volume, error rates, and latency percentiles.</p>
            <div className="feature-link">Metrics grounded in traces <ArrowRight size={14} /></div>
          </article>
          <article className="landing-feature">
            <div className="feature-icon feature-coral"><AlertTriangle size={20} /></div>
            <span className="feature-number">02 / DETECT</span>
            <h3>Know where something is wrong</h3>
            <p>Surface routes with rising errors or latency and group repeated signals into incidents.</p>
            <div className="feature-link">Clear signals, not more noise <ArrowRight size={14} /></div>
          </article>
          <article className="landing-feature">
            <div className="feature-icon feature-mint"><Search size={20} /></div>
            <span className="feature-number">03 / INVESTIGATE</span>
            <h3>Follow the evidence</h3>
            <p>Start from the affected service and route, then jump to the trace IDs behind the incident.</p>
            <div className="feature-link">Evidence over assumptions <ArrowRight size={14} /></div>
          </article>
        </div>
      </section>

      <section className="landing-workflow" id="workflow">
        <div className="workflow-intro">
          <span className="section-overline">A SIMPLE PATH TO THE SIGNAL</span>
          <h2>From request<br />to resolution.</h2>
          <p>Keep your existing OpenTelemetry workflow. NorthStar gives the telemetry a place to become an investigation.</p>
          <button className="workflow-link" onClick={onOpenDashboard} disabled={isAccessing}>Take a look inside <ArrowRight size={16} /></button>
        </div>
        <div className="workflow-steps">
          <div className="workflow-step">
            <span className="workflow-step-number">01</span>
            <div><strong>Connect</strong><p>Send OTLP traces from your service through the Collector.</p></div>
            <span className="workflow-step-tag">OpenTelemetry</span>
          </div>
          <div className="workflow-step">
            <span className="workflow-step-number">02</span>
            <div><strong>Understand</strong><p>NorthStar normalizes request spans and calculates service signals.</p></div>
            <span className="workflow-step-tag">Analytics</span>
          </div>
          <div className="workflow-step">
            <span className="workflow-step-number">03</span>
            <div><strong>Investigate</strong><p>Open an incident, review its impact, and follow related trace evidence.</p></div>
            <span className="workflow-step-tag">Evidence</span>
          </div>
        </div>
      </section>

      <section className="landing-cta" id="principles">
        <div className="cta-star"><Zap size={21} fill="currentColor" /></div>
        <div>
          <span className="section-overline">YOUR NEXT INVESTIGATION STARTS HERE</span>
          <h2>Make the unknown a little more understood.</h2>
          <p>Explore the NorthStar dashboard and see the incident workflow in action.</p>
        </div>
        <button className="landing-primary" onClick={onOpenDashboard} disabled={isAccessing}>Continue to NorthStar <ArrowRight size={17} /></button>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#" aria-label="NorthStar home">
          <span className="landing-brand-mark"><Zap size={16} fill="currentColor" /></span>
          <span>northstar<span className="brand-period">.</span></span>
        </a>
        <span>Observability for the moments that matter.</span>
        <span>Built for investigation. Powered by OpenTelemetry.</span>
      </footer>
    </main>
  )
}

function AuthPage({
  setupRequired,
  onBack,
  onAuthenticated,
}: {
  setupRequired: boolean
  onBack: () => void
  onAuthenticated: (user: AuthUser) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    setSubmitting(true)

    try {
      const response = await fetch(
        `${API_URL}/api/v1/auth/${setupRequired ? 'register' : 'login'}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            setupRequired ? { name, email, password } : { email, password },
          ),
        },
      )
      const result: { user?: AuthUser; error?: string } = await response.json()

      if (!response.ok || !result.user) {
        throw new Error(result.error ?? 'Could not authenticate with NorthStar.')
      }

      onAuthenticated(result.user)
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to reach NorthStar. Check that the API is running.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <header className="auth-header">
        <a className="landing-brand" href="#" onClick={(event) => { event.preventDefault(); onBack() }}>
          <span className="landing-brand-mark"><Zap size={18} fill="currentColor" /></span>
          <span>northstar<span className="brand-period">.</span></span>
        </a>
        <button className="auth-back" onClick={onBack}>Back to home</button>
      </header>

      <section className="auth-layout">
        <div className="auth-story">
          <span className="section-overline">YOUR LOCAL WORKSPACE</span>
          <h1>{setupRequired ? <>Make this space<br />your <span>NorthStar.</span></> : <>Welcome<br /><span>back.</span></>}</h1>
          <p>
            {setupRequired
              ? 'Create your local account to get started. Your password is stored as a secure hash on this machine.'
              : 'Sign in to continue to your NorthStar observability workspace.'}
          </p>
          <div className="auth-benefits">
            <div><ShieldCheck size={17} /><span>Your telemetry stays in your environment</span></div>
            <div><LockKeyhole size={17} /><span>Sessions use secure, HttpOnly cookies</span></div>
            <div><Activity size={17} /><span>One account for this local installation</span></div>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-icon"><LockKeyhole size={20} /></div>
          <span className="auth-card-kicker">{setupRequired ? 'FIRST-TIME SETUP' : 'SECURE SIGN IN'}</span>
          <h2>{setupRequired ? 'Create your account' : 'Sign in to NorthStar'}</h2>
          <p className="auth-card-description">
            {setupRequired
              ? 'Set up the single local account for this installation.'
              : 'Enter the credentials for your local account.'}
          </p>

          <form className="auth-form" onSubmit={submit}>
            {setupRequired && (
              <label className="auth-field">
                <span>Your name</span>
                <div className="auth-input-wrap">
                  <input
                    autoComplete="name"
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Alex Morgan"
                    required
                    value={name}
                  />
                </div>
              </label>
            )}
            <label className="auth-field">
              <span>Email address</span>
              <div className="auth-input-wrap">
                <Mail size={16} />
                <input
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  type="email"
                  value={email}
                />
              </div>
            </label>
            <label className="auth-field">
              <span>Password</span>
              <div className="auth-input-wrap">
                <LockKeyhole size={16} />
                <input
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  maxLength={128}
                  minLength={setupRequired ? 12 : undefined}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={setupRequired ? 'At least 12 characters' : 'Enter your password'}
                  required
                  type="password"
                  value={password}
                />
              </div>
            </label>

            {formError && <p className="auth-error" role="alert">{formError}</p>}

            <button className="auth-submit" disabled={submitting} type="submit">
              {submitting
                ? 'Please wait…'
                : setupRequired
                  ? 'Create local account'
                  : 'Sign in'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="auth-security-note">
            <ShieldCheck size={15} />
            <span>
              {setupRequired
                ? 'Use a unique password with at least 12 characters.'
                : 'No email-based password recovery is configured for this local MVP.'}
            </span>
          </div>
        </div>
      </section>
      <footer className="auth-footer">NorthStar · Local observability workspace</footer>
    </main>
  )
}

function App() {
  const [showDashboard, setShowDashboard] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [setupRequired, setSetupRequired] = useState(false)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [isAccessing, setIsAccessing] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [dashboardError, setDashboardError] = useState('')
  const [activeNav, setActiveNav] = useState('Overview')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [volume, setVolume] = useState<VolumePoint[]>([])
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [timeRange, setTimeRange] = useState(24)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [severityFilter, setSeverityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!showDashboard) return

    Promise.all([
      fetch(`${API_URL}/api/v1/analytics/overview?rangeHours=${timeRange}`, { credentials: 'include' }),
      fetch(`${API_URL}/api/v1/analytics/requests?rangeHours=${timeRange}`, { credentials: 'include' }),
      fetch(`${API_URL}/api/v1/incidents?rangeHours=${timeRange}`, { credentials: 'include' }),
      fetch(`${API_URL}/api/v1/services?rangeHours=${timeRange}`, { credentials: 'include' }),
    ])
      .then(async (responses) => {
        if (responses.some((response) => response.status === 401)) {
          setCurrentUser(null)
          setSetupRequired(false)
          setShowDashboard(false)
          setShowAuth(true)
          return
        }
        const failedResponse = responses.find((response) => !response.ok)
        if (failedResponse) {
          throw new Error(`Dashboard API returned HTTP ${failedResponse.status}`)
        }

        const [overviewData, volumeData, incidentData, serviceData] =
          await Promise.all(responses.map((response) => response.json()))
        setOverview(overviewData)
        setVolume(volumeData)
        setIncidents(Array.isArray(incidentData) ? incidentData : [])
        setServices(Array.isArray(serviceData) ? serviceData : [])
      })
      .catch((error: unknown) => {
        console.error('Failed to load dashboard data:', error)
        setDashboardError('Could not load dashboard data. Check that the NorthStar API is running.')
      })
      .finally(() => setLoading(false))
  }, [showDashboard, timeRange])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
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

  const normalizedSearch = searchQuery.trim().toLowerCase()
  const filteredServices = useMemo(
    () =>
      normalizedSearch
        ? services.filter((service) => service.service_name.toLowerCase().includes(normalizedSearch))
        : services,
    [normalizedSearch, services],
  )
  const filteredIncidents = useMemo(
    () =>
      incidents.filter((incident) => {
        const matchesSearch =
          !normalizedSearch ||
          [
            incident.title,
            incident.service_name,
            incident.affected_route,
            incident.status,
            incident.severity,
            ...incident.related_trace_ids,
          ].some((value) => value.toLowerCase().includes(normalizedSearch))
        const matchesSeverity =
          severityFilter === 'all' || incident.severity === severityFilter
        const matchesStatus =
          statusFilter === 'all' || incident.status === statusFilter
        return matchesSearch && matchesSeverity && matchesStatus
      }),
    [incidents, normalizedSearch, severityFilter, statusFilter],
  )

  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Services', icon: Server },
    { label: 'Analytics', icon: Activity },
    { label: 'Incidents', icon: AlertTriangle, badge: incidents.length },
  ]
  const userInitials =
    currentUser?.name
      .split(/\s+/)
      .map((part) => part[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase() ?? 'NS'

  async function openWorkspace() {
    setAccessError('')
    setIsAccessing(true)

    try {
      const setupResponse = await fetch(`${API_URL}/api/v1/auth/setup`)
      if (!setupResponse.ok) {
        throw new Error(`Account setup check failed with HTTP ${setupResponse.status}`)
      }
      const setup: { setupRequired: boolean } = await setupResponse.json()
      const sessionResponse = await fetch(`${API_URL}/api/v1/auth/me`, {
        credentials: 'include',
      })

      if (sessionResponse.ok) {
        const result: { user: AuthUser } = await sessionResponse.json()
        setCurrentUser(result.user)
        setShowAuth(false)
        setLoading(true)
        setShowDashboard(true)
        return
      }
      if (sessionResponse.status !== 401) {
        throw new Error(`Session check failed with HTTP ${sessionResponse.status}`)
      }

      setCurrentUser(null)
      setSetupRequired(setup.setupRequired)
      setShowAuth(true)
    } catch (error) {
      console.error('Unable to open NorthStar workspace:', error)
      setAccessError('Could not reach the NorthStar API. Start the API and try again.')
    } finally {
      setIsAccessing(false)
    }
  }

  function handleAuthenticated(user: AuthUser) {
    setCurrentUser(user)
    setShowAuth(false)
    setAccessError('')
    setDashboardError('')
    setLoading(true)
    setShowDashboard(true)
  }

  async function logout() {
    setLogoutError('')
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) {
        throw new Error(`Sign out failed with HTTP ${response.status}`)
      }
      setCurrentUser(null)
      setShowDashboard(false)
      setShowAuth(false)
    } catch (error) {
      console.error('Unable to sign out:', error)
      setLogoutError('Could not sign out. Please try again.')
    }
  }

  async function updateIncidentStatus(id: string, status: 'acknowledged' | 'resolved') {
    const updateResponse = await fetch(`${API_URL}/api/v1/incidents/${id}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!updateResponse.ok) {
      throw new Error(`Incident update failed with HTTP ${updateResponse.status}`)
    }
    const response = await fetch(`${API_URL}/api/v1/incidents`, {
      credentials: 'include',
    })
    if (!response.ok) {
      throw new Error(`Incident refresh failed with HTTP ${response.status}`)
    }
    const incidentData = await response.json()
    setIncidents(Array.isArray(incidentData) ? incidentData : [])
  }

  if (showAuth) {
    return (
      <AuthPage
        setupRequired={setupRequired}
        onBack={() => setShowAuth(false)}
        onAuthenticated={handleAuthenticated}
      />
    )
  }

  if (!showDashboard) {
    return (
      <LandingPage
        onOpenDashboard={openWorkspace}
        isAccessing={isAccessing}
        accessError={accessError}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand brand-home" onClick={() => setShowDashboard(false)} aria-label="Back to NorthStar home">
          <div className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </div>
          <span>NorthStar</span>
        </button>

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
          <button className="nav-item signout-item" onClick={() => void logout()}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
          {logoutError && <p className="logout-error" role="alert">{logoutError}</p>}
          <div className="operator">
            <div className="operator-avatar">{userInitials}</div>
            <div>
              <strong>{currentUser?.name ?? 'Local account'}</strong>
              <span>{currentUser?.email ?? ''}</span>
            </div>
            <ChevronRight size={16} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="search-box">
            <Search size={17} />
            <input
              ref={searchRef}
              aria-label="Search"
              placeholder="Search services, traces, incidents..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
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
              <label className="range-control">
                <Clock3 size={16} />
                <select
                  aria-label="Telemetry time range"
                  value={timeRange}
                  onChange={(event) => setTimeRange(Number(event.target.value))}
                >
                  <option value={1}>Last hour</option>
                  <option value={24}>Last 24 hours</option>
                  <option value={168}>Last 7 days</option>
                </select>
              </label>
              <div className="filter-control">
                <button
                  className="primary-button"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <ListFilter size={16} />
                  Filters
                  {(severityFilter !== 'all' || statusFilter !== 'all') && <span className="filter-count">1</span>}
                </button>
                {filtersOpen && (
                  <div className="filter-popover">
                    <div>
                      <label htmlFor="severity-filter">Severity</label>
                      <select
                        id="severity-filter"
                        value={severityFilter}
                        onChange={(event) => setSeverityFilter(event.target.value)}
                      >
                        <option value="all">All severities</option>
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="status-filter">Status</label>
                      <select
                        id="status-filter"
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                      >
                        <option value="all">All statuses</option>
                        <option value="open">Open</option>
                        <option value="acknowledged">Acknowledged</option>
                      </select>
                    </div>
                    <button
                      className="clear-filter"
                      onClick={() => {
                        setSeverityFilter('all')
                        setStatusFilter('all')
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="loading-card">Loading telemetry…</div>
          ) : dashboardError ? (
            <div className="loading-card dashboard-error" role="alert">{dashboardError}</div>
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
                  {filteredServices.length ? filteredServices.map((service) => (
                    <div className="table-row" key={service.service_name}>
                      <span className="service-name"><i /> {service.service_name}</span>
                      <span>{formatNumber(service.request_count)}</span>
                      <span>{formatNumber(service.error_count)}</span>
                      <span>{formatLatency(service.avg_latency)}</span>
                      <span><b className="health-pill">{service.error_count ? 'Degraded' : 'Healthy'}</b></span>
                    </div>
                  )                  ) : (
                    <div className="table-empty">
                      {normalizedSearch ? 'No services match your search.' : 'No services have reported telemetry in this time range.'}
                    </div>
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
              {filteredIncidents.length ? (
                <div className="incident-table">
                  {filteredIncidents.map((incident) => (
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
                  <strong>{normalizedSearch || severityFilter !== 'all' || statusFilter !== 'all' ? 'No matching incidents' : 'No active incidents'}</strong>
                  <span>{normalizedSearch || severityFilter !== 'all' || statusFilter !== 'all' ? 'Try changing or clearing the search and filters.' : 'Your services are operating normally.'}</span>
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
