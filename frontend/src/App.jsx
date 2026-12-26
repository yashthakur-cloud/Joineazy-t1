import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity, ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight,
  ClipboardList, ExternalLink, FileText, FolderKanban, LayoutDashboard, LogOut, Menu, Plus, Search, Settings2,
  Users, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errorMessage } from './api';
import { useAuth } from './AuthContext';
import {
  Button, DateLabel, Drawer, EmptyState, ErrorBanner, ExternalButton, Kpi, Modal, PageHeader, ProgressBar,
  Skeleton, StatusPill, SubmissionHint, ThemeToggle
} from './components';

const teal = '#0F766E';
const amber = '#D97706';
const rose = '#BE123C';
const AssignmentCompletionChart = lazy(() => import('./AdminCharts').then((module) => ({ default: module.AssignmentCompletionChart })));
const StatusDonutChart = lazy(() => import('./AdminCharts').then((module) => ({ default: module.StatusDonutChart })));
const GroupPerformanceChart = lazy(() => import('./AdminCharts').then((module) => ({ default: module.GroupPerformanceChart })));
const ChartSkeleton = ({ className }) => <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
const shortDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const toDateTimeLocal = (value) => {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};
const asPercent = (numerator, denominator) => denominator ? Math.round((Number(numerator) / Number(denominator)) * 100) : 0;
const roleHome = (user) => user?.role === 'admin' ? '/admin/dashboard' : '/student/assignments';

function Brand({ compact = false }) {
  return <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white"><span className="text-sm font-bold">J</span></span>
    {!compact && <span className="text-sm font-semibold tracking-tight text-gray-900">Joineazy</span>}</div>;
}

function Protected({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen bg-gray-50 p-8"><div className="mx-auto max-w-5xl"><Skeleton rows={5} /></div></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to={roleHome(user)} replace />;
  return <AppShell />;
}

const studentNav = [
  { to: '/student/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/student/groups', label: 'My Groups', icon: Users },
  { to: '/student/progress', label: 'Progress', icon: Activity }
];
const adminNav = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/admin/groups', label: 'Groups', icon: Users }
];

function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = user.role === 'admin' ? adminNav : studentNav;
  const page = location.pathname.includes('/tracking') ? 'Submission tracker'
    : nav.find((item) => location.pathname.startsWith(item.to))?.label || 'Joineazy';
  const sidebar = <div className="flex h-full flex-col bg-white">
    <div className="flex h-14 items-center border-b border-gray-200 px-5"><Link to="/" onClick={() => setMobileOpen(false)} aria-label="Joineazy home"><Brand /></Link></div>
    <nav className="flex-1 space-y-1 px-3 py-5">
      {nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setMobileOpen(false)}
        className={({ isActive }) => `flex h-9 items-center gap-2.5 rounded-md border-l-2 px-3 text-sm font-medium ${isActive ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}>
        <Icon size={16} />{label}
      </NavLink>)}
    </nav>
    <div className="border-t border-gray-200 p-4">
      <div className="truncate text-sm font-medium text-gray-900">{user.full_name}</div>
      <div className="mt-0.5 truncate text-xs text-gray-500">{user.student_id || user.email}</div>
    </div>
  </div>;
  return <div className="app-background min-h-screen bg-gray-50">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[230px] border-r border-gray-200 lg:block">{sidebar}</aside>
    {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Close navigation" className="absolute inset-0 bg-gray-900/30" onClick={() => setMobileOpen(false)} /><aside className="absolute inset-y-0 left-0 w-[260px] border-r border-gray-200">{sidebar}</aside></div>}
    <div className="lg:pl-[230px]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3"><button className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu size={19} /></button><span className="text-sm font-semibold text-gray-900">{page}</span></div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="hidden max-w-40 truncate text-sm text-gray-600 sm:inline">{user.full_name}</span>
          <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-600">{user.role === 'admin' ? 'Professor' : 'Student'}</span>
          <button onClick={logout} className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"><LogOut size={15} /><span className="hidden sm:inline">Log out</span></button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
    </div>
  </div>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-gray-50" />;
  return <Navigate to={user ? roleHome(user) : '/login'} replace />;
}

function LandingPage() {
  const { user, loading, logout } = useAuth();
  const [activeRole, setActiveRole] = useState('student');
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  if (loading) return <div className="min-h-screen bg-gray-50 p-8"><div className="mx-auto max-w-5xl"><Skeleton rows={3} /></div></div>;
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || '';
  const initials = user?.full_name?.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U';

  const roleDetails = {
    student: {
      label: 'For students',
      heading: 'Know what is due, who is on your team, and what is confirmed.',
      description: 'Keep assignment deadlines and group progress visible, then record your confirmation after uploading work to OneDrive.',
      icon: Users,
      steps: [
        { label: 'Review', title: 'See your assigned work', detail: 'Check assignment details, target group, due date, and current progress from one list.', status: 'Pending', meta: 'Assignment overview' },
        { label: 'Work', title: 'Coordinate with your group', detail: 'Review your group roster and see which members have confirmed their part.', status: '2 of 3 confirmed', meta: 'Team Alpha' },
        { label: 'Confirm', title: 'Keep a clear submission record', detail: 'Upload through the assignment OneDrive link, then confirm in Joineazy with an optional note.', status: 'Confirmation recorded', meta: 'Submission history' }
      ]
    },
    professor: {
      label: 'For professors',
      heading: 'Assign work clearly and see progress without chasing updates.',
      description: 'Target the whole class or selected groups, then review completion by assignment, group, or student.',
      icon: Activity,
      steps: [
        { label: 'Create', title: 'Set the assignment and audience', detail: 'Add a deadline and OneDrive link, then target all students or selected groups.', status: 'Specific groups', meta: 'Assignment setup' },
        { label: 'Monitor', title: 'Spot progress and overdue work', detail: 'Use class analytics and group performance to see where confirmations are still pending.', status: '6 of 8 confirmed', meta: 'Class overview' },
        { label: 'Track', title: 'Open the student-level record', detail: 'Review group-wise or student-wise status, confirmation time, and notes; export the filtered list.', status: 'Tracker ready', meta: 'Submission tracker' }
      ]
    }
  };
  const detail = roleDetails[activeRole];
  const RoleIcon = detail.icon;
  const faqs = [
    {
      question: 'What does Joineazy help me do?',
      answer: 'Joineazy organizes academic assignments, student groups, deadlines, and submission confirmations. Students can see what is assigned and coordinate with classmates; professors can review completion across the class.'
    },
    {
      question: 'Does Joineazy upload or check my assignment file?',
      answer: 'No. Students open the professor-provided OneDrive link and upload their file there. Joineazy records the student confirmation and its timestamp; it does not inspect or verify the uploaded file.'
    },
    {
      question: 'How do students get an account?',
      answer: 'Students can create an account using their name, email, student ID, and password through the registration page. Email addresses and student IDs must be unique.'
    },
    {
      question: 'How is a professor account created?',
      answer: 'Professor accounts are created separately by an administrator. The public student registration form does not create professor accounts.'
    },
    {
      question: 'Can assignments be given to only selected groups?',
      answer: 'Yes. A professor can target every student or choose one or more groups. Students see assignments that target the whole class or a group they belong to.'
    },
    {
      question: 'What does overdue mean?',
      answer: 'An assignment is shown as overdue when its deadline has passed and the student has not confirmed it. Confirmed submissions retain their confirmation status.'
    }
  ];

  return <div className="app-background min-h-screen bg-gray-50">
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
      <div className="flex h-16 w-full items-center justify-between px-4 sm:px-8 lg:px-12 2xl:px-16">
        <Link to="/" aria-label="Joineazy home" className="rounded focus:outline-none focus:ring-2 focus:ring-teal-700/30"><Brand /></Link>
        <nav aria-label="Main navigation" className="flex items-center gap-2">
          <ThemeToggle />
          {user ? <>
            <Link to={roleHome(user)} aria-label={`Open ${user.role === 'admin' ? 'professor' : 'student'} workspace for ${user.full_name}`}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-gray-200 bg-white px-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
              <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-[10px] font-semibold text-white">{initials}</span>
              <span className="hidden sm:inline">{firstName}</span>
            </Link>
            <button type="button" onClick={logout} className="inline-flex h-9 items-center rounded-md px-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900">Log out</button>
          </> : <>
            <Link to="/login" className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-gray-700 hover:bg-gray-50">Sign in</Link>
            <Link to="/register" className="inline-flex h-9 items-center rounded-md bg-teal-700 px-3 text-sm font-medium text-white hover:bg-teal-800">Get started</Link>
          </>}
        </nav>
      </div>
    </header>

    <main className="w-full space-y-20 px-4 py-12 sm:px-8 sm:py-16 lg:px-12 2xl:px-16">
      <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">A shared workspace for academic work</p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-gray-900 sm:text-5xl sm:leading-tight">Make group assignments easier to follow.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-gray-600">
            Joineazy brings deadlines, student groups, and submission confirmations into one clear workflow—for students who need to stay on track and professors who need a reliable view of progress.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {user
              ? <Link to={roleHome(user)} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Open your workspace<ArrowRight size={15} /></Link>
              : <>
                <Link to="/register" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Create student account<ArrowRight size={15} /></Link>
                <Link to="/login" className="inline-flex h-10 items-center justify-center rounded-md border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50">Sign in</Link>
              </>}
          </div>
          <p className="mt-3 text-xs text-gray-500">{user ? `Signed in as ${user.full_name}.` : 'Student self-registration is open. Professor access is provisioned separately.'}</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4">
            <div><div className="text-xs font-medium uppercase tracking-wider text-gray-500">Workflow preview</div><div className="mt-1 text-sm font-semibold text-gray-900">{detail.label}</div></div>
            <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-1" aria-label="Choose a product view">
              {Object.entries(roleDetails).map(([role, item]) => <button key={role} type="button" onClick={() => { setActiveRole(role); setActiveStep(0); }}
                aria-pressed={activeRole === role} className={`rounded px-3 py-1.5 text-xs font-medium ${activeRole === role ? 'bg-white text-teal-800 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>{item.label}</button>)}
            </div>
          </div>
          <div aria-live="polite" className="border-b border-gray-200 py-4">
            <div className="flex items-start gap-2.5"><RoleIcon size={17} className="mt-0.5 shrink-0 text-teal-700" /><div>
              <h2 className="text-sm font-semibold text-gray-900">{detail.heading}</h2>
              <p className="mt-1 text-sm leading-6 text-gray-600">{detail.description}</p>
            </div></div>
          </div>
          <div className="grid gap-5 py-5 sm:grid-cols-[150px_1fr]">
            <div className="flex gap-2 sm:flex-col">
              {detail.steps.map((step, index) => <button key={step.label} type="button" onClick={() => setActiveStep(index)} aria-pressed={activeStep === index}
                className={`flex flex-1 items-center gap-2 rounded-md border px-3 py-2 text-left text-xs font-medium sm:flex-none ${activeStep === index ? 'border-teal-200 bg-teal-50 text-teal-800' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] tabular-nums ${activeStep === index ? 'border-teal-700 bg-teal-700 text-white' : 'border-gray-300 bg-white'}`}>{index + 1}</span>{step.label}
              </button>)}
            </div>
            <div aria-live="polite" className="min-h-40 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-gray-500">{detail.steps[activeStep].meta}</p><h2 className="mt-1 text-sm font-semibold text-gray-900">{detail.steps[activeStep].title}</h2></div>
                <span className={`whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium ${activeStep === 2 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>{detail.steps[activeStep].status}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-gray-600">{detail.steps[activeStep].detail}</p>
              <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-3">
                <span className="text-xs tabular-nums text-gray-500">Step {activeStep + 1} of {detail.steps.length}</span>
                <button type="button" onClick={() => setActiveStep((activeStep + 1) % detail.steps.length)} className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800">Next step<ArrowRight size={13} /></button>
              </div>
            </div>
          </div>
          <p className="border-t border-gray-200 pt-3 text-xs text-gray-500">Illustrative workflow preview; it does not display live account data.</p>
        </div>
      </section>

      <section aria-labelledby="outcomes-title">
        <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-wider text-teal-800">The outcome</p><h2 id="outcomes-title" className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">Less uncertainty around shared work.</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">A common view of deadlines, group membership, and confirmation status helps everyone understand what has happened and what still needs attention.</p></div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { icon: ClipboardList, title: 'Clear next steps', text: 'Students can find assignment details, due dates, and the submission link together.' },
            { icon: Users, title: 'Visible team progress', text: 'Groups can see member confirmations instead of relying on scattered updates.' },
            { icon: Activity, title: 'Useful oversight', text: 'Professors can filter and review progress at class, group, and student levels.' }
          ].map(({ icon: Icon, title, text }) => <article key={title} className="rounded-lg border border-gray-200 bg-white p-5">
            <Icon size={18} className="text-teal-700" /><h3 className="mt-4 text-sm font-semibold text-gray-900">{title}</h3><p className="mt-2 text-sm leading-6 text-gray-600">{text}</p>
          </article>)}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]" aria-labelledby="faq-title">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-teal-800">Questions and answers</p><h2 id="faq-title" className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">Frequently asked questions</h2><p className="mt-3 text-sm leading-6 text-gray-600">{user ? 'Your account is ready. Open your workspace to continue.' : 'Need an account? Students can register online. If you are a professor, contact your Joineazy administrator for access.'}</p>
          <Link to={user ? roleHome(user) : '/register'} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800">{user ? 'Open your workspace' : 'Create a student account'}<ArrowRight size={14} /></Link>
        </div>
        <div className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
          {faqs.map((faq, index) => <section key={faq.question} className="px-4 sm:px-5">
            <h3><button type="button" aria-expanded={openFaq === index} aria-controls={`landing-faq-${index}`} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
              className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-sm font-medium text-gray-900">
              {faq.question}<span aria-hidden="true" className="text-lg font-normal text-teal-700">{openFaq === index ? '−' : '+'}</span>
            </button></h3>
            <p id={`landing-faq-${index}`} hidden={openFaq !== index} className="pb-4 pr-8 text-sm leading-6 text-gray-600">{faq.answer}</p>
          </section>)}
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white px-5 py-8 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{user ? 'Welcome back' : 'Get started'}</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-gray-900">{user ? `Welcome back, ${firstName}.` : 'Bring your next group assignment into focus.'}</h2>
          <p className="mt-2 text-sm text-gray-600">{user ? 'Your workspace is ready whenever you are.' : 'Create a student account or sign in to continue to your workspace.'}</p></div>
        <div className="mt-5 flex shrink-0 flex-col gap-2 sm:mt-0">{user
          ? <Link to={roleHome(user)} className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Open your workspace<ArrowRight size={14} /></Link>
          : <><Link to="/register" className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Create student account<ArrowRight size={14} /></Link><Link to="/login" className="inline-flex h-9 items-center justify-center rounded-md border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50">Sign in</Link></>}</div>
      </section>
    </main>

    <footer className="border-t border-gray-200 bg-white">
      <div className="flex w-full flex-col gap-3 px-4 py-5 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12 2xl:px-16">
        <span>Joineazy — Student, Group &amp; Assignment Management</span>
        <div className="flex gap-4">{user ? <Link to={roleHome(user)} className="hover:text-gray-900">Your workspace</Link> : <><Link to="/login" className="hover:text-gray-900">Sign in</Link><Link to="/register" className="hover:text-gray-900">Student registration</Link></>}</div>
      </div>
    </footer>
  </div>;
}

function AuthLayout({ children }) {
  return <main className="app-background relative flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 py-12">
    <div className="fixed right-4 top-4 z-20"><ThemeToggle /></div>
    <Link to="/" aria-label="Joineazy home" className="mb-5 rounded focus:outline-none focus:ring-2 focus:ring-teal-700/30"><Brand /></Link><div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8">{children}</div>
    <p className="mt-5 text-xs text-gray-500">A clear place for assignments, groups, and progress.</p>
  </main>;
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState('student');
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true);
    try { navigate(roleHome(await login({ ...values, role: accountType === 'professor' ? 'admin' : 'student' })), { replace: true }); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const fillDemo = (type) => {
    setAccountType(type);
    setValues(type === 'professor'
      ? { email: 'prof.sharma@joineazy.edu', password: 'Admin@123' }
      : { email: 'alice@joineazy.edu', password: 'Student@123' });
    setError('');
  };
  return <AuthLayout>
    <div className="mb-5"><h1 className="text-lg font-semibold tracking-tight text-gray-900">Sign in</h1><p className="mt-1 text-sm text-gray-500">Choose your account type to continue.</p></div>
    <div role="group" aria-label="Account type" className="mb-5 grid grid-cols-2 rounded-md border border-gray-200 bg-gray-50 p-1">
      {['student', 'professor'].map((type) => <button key={type} type="button" aria-pressed={accountType === type}
        onClick={() => { setAccountType(type); setError(''); }}
        className={`h-9 rounded px-3 text-sm font-medium capitalize transition-colors ${accountType === type ? 'bg-white text-teal-800 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
        {type}
      </button>)}
    </div>
    {import.meta.env.DEV && <div className="mb-5 rounded-md border border-dashed border-gray-300 p-3">
      <p className="mb-2 text-xs font-medium text-gray-600">Local demo accounts</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => fillDemo('student')} className="h-8 rounded border border-gray-300 bg-white px-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Use student demo</button>
        <button type="button" onClick={() => fillDemo('professor')} className="h-8 rounded border border-gray-300 bg-white px-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Use professor demo</button>
      </div>
      <p className="mt-2 text-[11px] leading-4 text-gray-500">Only shown in local development. Demo accounts require seeded development data.</p>
    </div>}
    <ErrorBanner>{error}</ErrorBanner>
    <form className="space-y-4" onSubmit={submit}>
      <Field label="Email" type="email" autoComplete="email" required value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} />
      <Field label="Password" type="password" autoComplete="current-password" required value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} />
      <Button className="w-full" disabled={busy}>{busy ? 'Signing in…' : `Sign in as ${accountType}`}</Button>
    </form>
    {accountType === 'student'
      ? <p className="mt-5 text-center text-sm text-gray-600">New student? <Link to="/register" className="font-medium text-teal-700 hover:text-teal-800">Create an account</Link></p>
      : <p className="mt-5 text-center text-sm text-gray-600">Professor accounts are created by an administrator.</p>}
  </AuthLayout>;
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ full_name: '', email: '', student_id: '', password: '', confirm_password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (values.password !== values.confirm_password) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const { confirm_password, ...payload } = values;
      navigate(roleHome(await register(payload)), { replace: true });
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  return <AuthLayout>
    <div className="mb-6"><h1 className="text-lg font-semibold tracking-tight text-gray-900">Create student account</h1><p className="mt-1 text-sm text-gray-500">Register with your assigned student ID.</p></div>
    <ErrorBanner>{error}</ErrorBanner>
    <form className="space-y-4" onSubmit={submit}>
      <Field label="Full Name" required value={values.full_name} onChange={(e) => setValues({ ...values, full_name: e.target.value })} />
      <Field label="Email" type="email" required value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} />
      <Field label="Student ID" required value={values.student_id} onChange={(e) => setValues({ ...values, student_id: e.target.value })} />
      <Field label="Password" type="password" required minLength={8} value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} />
      <Field label="Confirm Password" type="password" required value={values.confirm_password} onChange={(e) => setValues({ ...values, confirm_password: e.target.value })} />
      <Button className="w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</Button>
    </form>
    <p className="mt-5 text-center text-sm text-gray-600">Already registered? <Link to="/login" className="font-medium text-teal-700">Sign in</Link></p>
  </AuthLayout>;
}

function Field({ label, className = '', ...props }) {
  const id = props.id || label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return <label htmlFor={id} className="block text-xs font-medium text-gray-700">{label}
    <input id={id} className={`mt-1.5 h-10 w-full rounded-md border border-gray-300 px-3 text-sm text-gray-800 ${className}`} {...props} />
  </label>;
}

function StatGrid({ items }) {
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((item) => <Kpi key={item.label} {...item} />)}</div>;
}

function AssignmentTable({ assignments, isAdmin, onDetail, onConfirm, onEdit, onDelete }) {
  if (!assignments.length) return <EmptyState title="No assignments found" description="Try another filter or search, or check back when assignments are available." />;
  return <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
    <div className="hidden overflow-x-auto sm:block">
      <table className="w-full min-w-[840px] text-left text-sm">
        <thead className="border-b border-gray-200 bg-gray-50 text-xs font-medium uppercase tracking-wider text-gray-500">
          <tr><th className="px-4 py-2.5">Assignment</th><th className="px-4 py-2.5">Target</th><th className="px-4 py-2.5">Due Date</th>
            <th className="px-4 py-2.5">{isAdmin ? 'Completion' : 'Group Progress'}</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {assignments.map((a) => {
            const confirmed = a.status === 'confirmed';
            const overdue = !confirmed && (a.overdue || new Date(a.due_date) < new Date());
            const progress = isAdmin ? asPercent(a.confirmed_count, a.expected_count) : asPercent(a.group_progress?.[0]?.confirmed_members, a.group_progress?.[0]?.total_members);
            return <tr key={a.id} className="hover:bg-gray-50/60">
              <td className="px-4 py-3 align-middle">{isAdmin ? <Link to={`/admin/assignments/${a.id}/tracking`} className="text-left font-medium text-gray-900 hover:text-teal-800">{a.title}</Link> : <button onClick={() => onDetail(a)} className="text-left font-medium text-gray-900 hover:text-teal-800">{a.title}</button>}<p className="mt-1 max-w-xs truncate text-xs text-gray-500">{a.description}</p></td>
              <td className="px-4 py-3 align-middle">{a.target_type === 'all' ? <span className="inline-flex whitespace-nowrap rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-700">All Students</span> : <span className="text-sm text-gray-700">{(a.target_groups || []).map((g) => g.name).join(', ') || 'Specific groups'}</span>}</td>
              <td className={`px-4 py-3 align-middle text-sm ${overdue ? 'text-rose-700' : !confirmed && (new Date(a.due_date) - Date.now() < 3 * 86400000) ? 'text-amber-700' : 'text-gray-600'}`}><DateLabel value={a.due_date} /></td>
              <td className="px-4 py-3 align-middle">
                {isAdmin ? <ProgressBar value={progress} label={`${a.confirmed_count || 0}/${a.expected_count || 0}`} /> :
                  a.group_progress?.length ? <div title={a.group_progress.map((g) => `${g.name}: ${g.confirmed_members}/${g.total_members}`).join(', ')}><ProgressBar value={progress} label={`${a.group_progress[0].confirmed_members}/${a.group_progress[0].total_members}`} /></div> : <span className="text-xs text-gray-500">Personal</span>}
              </td>
              <td className="px-4 py-3 align-middle"><StatusPill status={confirmed ? 'confirmed' : overdue ? 'overdue' : 'pending'} /></td>
              <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                {isAdmin ? <div className="inline-flex items-center justify-end gap-2"><Link className="text-xs font-medium text-teal-700 hover:text-teal-800" to={`/admin/assignments/${a.id}/tracking`}>Track</Link><button className="text-xs text-gray-600 hover:text-gray-900" onClick={() => onEdit(a)}>Edit</button><button className="text-xs text-rose-700 hover:text-rose-800" onClick={() => onDelete(a)}>Delete</button></div>
                  : <div className="inline-flex items-center justify-end gap-2">{confirmed ? <><SubmissionHint confirmed confirmedAt={a.confirmed_at} /><Button variant="secondary" className="h-8 px-3 text-xs" onClick={() => onConfirm(a, true)}>View Receipt</Button></> :
                    <><ExternalButton href={a.onedrive_link} /><Button className="h-8 px-3 text-xs" onClick={() => onConfirm(a, false)}>Confirm Submission</Button></>}</div>}
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <div className="divide-y divide-gray-200 sm:hidden">
      {assignments.map((a) => <article key={`mobile-${a.id}`} className="space-y-3 p-4">
        {isAdmin ? <Link className="text-left text-sm font-medium text-gray-900" to={`/admin/assignments/${a.id}/tracking`}>{a.title}</Link> : <button className="text-left text-sm font-medium text-gray-900" onClick={() => onDetail(a)}>{a.title}</button>}
        <div className="flex items-center justify-between"><DateLabel value={a.due_date} className="text-xs text-gray-500" /><StatusPill status={a.status === 'confirmed' ? 'confirmed' : a.overdue ? 'overdue' : 'pending'} /></div>
        {isAdmin ? <div className="flex items-center gap-3"><Link className="text-xs font-medium text-teal-700" to={`/admin/assignments/${a.id}/tracking`}>Track</Link><button className="text-xs text-gray-600" onClick={() => onEdit(a)}>Edit</button><button className="text-xs text-rose-700" onClick={() => onDelete(a)}>Delete</button></div>
          : <div className="flex gap-2"><ExternalButton href={a.onedrive_link} /><Button className="h-8 px-3 text-xs" onClick={() => onConfirm(a, a.status === 'confirmed')}>{a.status === 'confirmed' ? 'View Receipt' : 'Confirm Submission'}</Button></div>}
      </article>)}
    </div>
  </div>;
}

function StudentAssignments() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(null);
  const [detail, setDetail] = useState(null);
  const [step, setStep] = useState(1);
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { setAssignments((await api.get('/assignments')).data.assignments); } catch (e) { toast.error(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const matches = useMemo(() => assignments.filter((a) => {
    const confirmed = a.status === 'confirmed';
    const overdue = !confirmed && (a.overdue || new Date(a.due_date) < new Date());
    const category = confirmed ? 'confirmed' : overdue ? 'overdue' : 'pending';
    return (filter === 'all' || filter === category) && `${a.title} ${a.description} ${(a.target_groups || []).map((g) => g.name).join(' ')}`.toLowerCase().includes(search.toLowerCase());
  }), [assignments, filter, search]);
  const confirmed = assignments.filter((a) => a.status === 'confirmed').length;
  const overdue = assignments.filter((a) => a.status !== 'confirmed' && (a.overdue || new Date(a.due_date) < new Date())).length;
  const openConfirm = (assignment, receipt = false) => {
    setActive(assignment); setError(''); setVerified(false); setNote(''); setStep(receipt ? 2 : 1);
  };
  const openDetail = async (assignment) => {
    setDetail({ assignment, groups: null });
    try { setDetail((await api.get(`/assignments/${assignment.id}`)).data); } catch (e) { toast.error(errorMessage(e)); }
  };
  const submit = async () => {
    setSaving(true); setError('');
    try {
      await api.post(`/submissions/${active.id}/confirm`, {
        confirmed_step_one: true, confirmed_step_two: true,
        group_id: active.group_progress?.[0]?.id, notes: note
      });
      toast.success('Submission confirmation recorded.');
      setActive(null); await load();
    } catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
  };
  const tabs = ['all', 'pending', 'confirmed', 'overdue'];
  return <>
    <PageHeader title="Assignments" subtitle="Review deadlines and confirm work submitted to OneDrive." />
    <StatGrid items={[
      { label: 'Assigned', value: assignments.length }, { label: 'Confirmed', value: confirmed },
      { label: 'Pending', value: assignments.length - confirmed - overdue }, { label: 'Overdue', value: overdue }
    ]} />
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between text-xs text-gray-500"><span>Overall completion</span><span className="tabular-nums">{confirmed}/{assignments.length} confirmed</span></div>
      <ProgressBar value={asPercent(confirmed, assignments.length)} />
    </div>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {tabs.map((tab) => <button key={tab} onClick={() => setFilter(tab)} className={`border-b-2 px-3 py-2 text-sm capitalize ${filter === tab ? 'border-teal-700 font-medium text-teal-800' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{tab}</button>)}
      </div>
      <div className="relative w-full sm:w-64"><Search size={15} className="absolute left-3 top-2.5 text-gray-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assignments" className="h-9 w-full rounded-md border border-gray-300 pl-9 pr-3 text-sm" /></div>
    </div>
    {loading ? <Skeleton /> : <AssignmentTable assignments={matches} onDetail={openDetail} onConfirm={openConfirm} />}

    <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active?.status === 'confirmed' ? 'Submission receipt' : `Confirm submission · Step ${step} of 2`}
      footer={active?.status === 'confirmed' ? <Button variant="secondary" onClick={() => setActive(null)}>Close</Button> : step === 1 ?
        <><Button variant="secondary" onClick={() => setActive(null)}>Cancel</Button><Button disabled={!verified} onClick={() => setStep(2)}>Continue to Confirm<ArrowRight size={14} /></Button></> :
        <><Button variant="secondary" onClick={() => setStep(1)}>Go Back</Button><Button disabled={saving} onClick={submit}>{saving ? 'Saving…' : 'Confirm Submission'}</Button></>}>
      {active && <div className="space-y-4">
        <ErrorBanner>{error}</ErrorBanner>
        {active.status === 'confirmed' ? <><div className="rounded-md border border-emerald-200 bg-emerald-50 p-4"><div className="font-medium text-emerald-800">{active.title}</div><p className="mt-2 text-sm text-emerald-700">Confirmation recorded {active.confirmed_at ? new Date(active.confirmed_at).toLocaleString() : 'successfully'}.</p></div>{active.notes && <p className="text-sm text-gray-600">Note: {active.notes}</p>}</>
          : step === 1 ? <><p className="text-sm text-gray-700"><span className="font-medium">{active.title}</span> · due {shortDate(active.due_date)}</p><ExternalButton href={active.onedrive_link} /><p className="text-sm text-gray-700">Have you uploaded your completed work to the OneDrive link above?</p><label className="flex cursor-pointer items-start gap-2 rounded-md border border-gray-200 p-3 text-sm text-gray-700"><input type="checkbox" className="mt-0.5 accent-teal-700" checked={verified} onChange={(e) => setVerified(e.target.checked)} /><span>Yes, I have submitted</span></label></>
            : <>
              <div className="space-y-2 rounded-md border border-gray-200 bg-gray-50 p-4 text-sm">
                <p><span className="text-gray-500">Assignment</span><br /><span className="font-medium text-gray-900">{active.title}</span></p>
                <p><span className="text-gray-500">Linked group</span><br /><span className="text-gray-900">{active.group_progress?.[0]?.name || 'Personal submission'}</span></p>
                <p><span className="text-gray-500">Student</span><br /><span className="text-gray-900">{user.full_name} · {user.student_id}</span></p>
                <p className="text-xs text-gray-500">Your confirmation timestamp will be recorded for the professor.</p>
              </div>
              <label className="block text-xs font-medium text-gray-700">Submission Note <span className="font-normal text-gray-500">(optional)</span><textarea rows="3" maxLength="2000" value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" /></label>
            </>}
      </div>}
    </Modal>
    <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} title="Assignment details">
      {!detail?.groups ? <Skeleton rows={3} /> : <div className="space-y-5">
        <div><h3 className="text-base font-semibold text-gray-900">{detail.assignment.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{detail.assignment.description || 'No description provided.'}</p></div>
        <div className="flex items-center justify-between border-y border-gray-200 py-3 text-sm"><span className="text-gray-500">Due date</span><DateLabel value={detail.assignment.due_date} className="text-gray-800" /></div>
        <ExternalButton href={detail.assignment.onedrive_link} />
        {detail.groups.map((group) => <section key={group.id} className="rounded-lg border border-gray-200">
          <div className="border-b border-gray-200 px-4 py-3 text-sm font-medium text-gray-900">{group.name}</div>
          {group.members.map((member) => <div key={member.id} className="flex items-center justify-between border-b border-gray-100 px-4 py-3 last:border-0"><div><div className="text-sm text-gray-800">{member.full_name}</div><div className="text-xs text-gray-500">{member.student_id}</div></div><StatusPill status={member.status} /></div>)}
        </section>)}
        {detail.assignment.status !== 'confirmed' && <Button onClick={() => { setDetail(null); openConfirm(detail.assignment); }}>Confirm Submission</Button>}
      </div>}
    </Drawer>
  </>;
}

function StudentGroups() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [create, setCreate] = useState({ name: '', description: '' });
  const [createError, setCreateError] = useState('');
  const [busy, setBusy] = useState(false);
  const [inviteGroup, setInviteGroup] = useState(null);
  const [identifier, setIdentifier] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [inviteError, setInviteError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { setGroups((await api.get('/groups/my')).data.groups); } catch (e) { toast.error(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!inviteGroup || identifier.trim().length < 1) { setSuggestions([]); return undefined; }
    const timer = setTimeout(() => api.get('/students/search', { params: { q: identifier } }).then(({ data }) => setSuggestions(data.students)).catch(() => setSuggestions([])), 220);
    return () => clearTimeout(timer);
  }, [inviteGroup, identifier]);
  const createGroup = async (event) => {
    event.preventDefault(); setBusy(true); setCreateError('');
    try { await api.post('/groups', create); setCreateOpen(false); setCreate({ name: '', description: '' }); await load(); toast.success('Group created.'); }
    catch (e) { setCreateError(errorMessage(e)); } finally { setBusy(false); }
  };
  const addMember = async (event) => {
    event.preventDefault(); setInviteError('');
    try { await api.post(`/groups/${inviteGroup.id}/members`, { identifier }); toast.success('Student added to the group.'); setInviteGroup(null); setIdentifier(''); setSuggestions([]); await load(); }
    catch (e) { setInviteError(errorMessage(e)); }
  };
  const removeMember = async (group, member) => {
    if (!window.confirm(`Remove ${member.full_name} from ${group.name}?`)) return;
    try { await api.delete(`/groups/${group.id}/members/${member.id}`); toast.success('Member removed.'); await load(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  if (loading) return <><PageHeader title="My Groups" subtitle="Coordinate work and manage your group rosters." /><Skeleton /></>;
  return <>
    <PageHeader title="My Groups" subtitle="Coordinate work and manage your group rosters." action={<Button onClick={() => setCreateOpen(true)}><Plus size={15} />Create Group</Button>} />
    {groups.length ? <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
      {groups.map((group) => {
        const leader = group.my_role === 'leader';
        const rate = asPercent(group.confirmed_group_work, group.assigned_group_work);
        return <article key={group.id} className="flex h-full flex-col rounded-lg border border-gray-200 bg-white p-5">
          <div><div className="flex items-start justify-between gap-2"><h2 className="text-sm font-semibold text-gray-900">{group.name}</h2>{leader && <span className="inline-flex rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-700">Leader</span>}</div><p className="mt-2 min-h-10 text-sm text-gray-500">{group.description || 'No group description.'}</p></div>
          <div className="mt-4"><div className="mb-2 text-xs text-gray-500">Assignment progress</div><ProgressBar value={rate} label={`${group.confirmed_group_work || 0}/${group.assigned_group_work || 0}`} /></div>
          <div className="mt-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-gray-500">Members · {group.members?.length || 0}</h3>
            {group.members?.map((member) => <div key={member.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-sm text-gray-800">{member.full_name}{member.id === user.id && ' (you)'}</div><div className="truncate text-xs tabular-nums text-gray-500">{member.student_id} · {member.email}</div></div>
              <div className="flex items-center gap-1">{member.member_role === 'leader' && <span className="text-xs text-gray-500">Leader</span>}{leader && member.id !== user.id && <button title="Remove member" aria-label={`Remove ${member.full_name}`} onClick={() => removeMember(group, member)} className="rounded p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-700"><X size={14} /></button>}</div>
            </div>)}
          </div>
          <div className="mt-auto border-t border-gray-100 pt-4"><Button variant="secondary" className="w-full" onClick={() => { setInviteGroup(group); setIdentifier(''); setInviteError(''); }}><Plus size={14} />Add Member</Button></div>
        </article>;
      })}
    </div> : <EmptyState title="You are not in a group yet" description="Create a group to coordinate assignment work with classmates." action={<Button onClick={() => setCreateOpen(true)}><Plus size={14} />Create Group</Button>} />}

    <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Group" footer={<><Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button><Button disabled={busy} onClick={() => document.getElementById('create-group-form').requestSubmit()}>{busy ? 'Creating…' : 'Create Group'}</Button></>}>
      <form id="create-group-form" className="space-y-4" onSubmit={createGroup}><ErrorBanner>{createError}</ErrorBanner><Field label="Group Name" required value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} /><label className="block text-xs font-medium text-gray-700">Description <span className="font-normal text-gray-500">(optional)</span><textarea value={create.description} onChange={(e) => setCreate({ ...create, description: e.target.value })} rows="3" className="mt-1.5 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" /></label><p className="text-xs text-gray-500">You will be added as the group leader.</p></form>
    </Modal>
    <Modal open={Boolean(inviteGroup)} onClose={() => setInviteGroup(null)} title={`Add member · ${inviteGroup?.name || ''}`} footer={<><Button variant="secondary" onClick={() => setInviteGroup(null)}>Cancel</Button><Button onClick={() => document.getElementById('invite-form').requestSubmit()}>Add Member</Button></>}>
      <form id="invite-form" className="relative space-y-3" onSubmit={addMember}><ErrorBanner>{inviteError}</ErrorBanner><label className="block text-xs font-medium text-gray-700">Student email or ID<input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="name@example.edu or STU-1001" className="mt-1.5 h-10 w-full rounded-md border border-gray-300 px-3 text-sm" /></label>
        {suggestions.length > 0 && <div className="max-h-40 overflow-auto rounded-md border border-gray-200">{suggestions.map((s) => <button type="button" key={s.id} onClick={() => { setIdentifier(s.email); setSuggestions([]); }} className="block w-full border-b border-gray-100 px-3 py-2 text-left last:border-0 hover:bg-gray-50"><span className="block text-sm text-gray-800">{s.full_name}</span><span className="text-xs text-gray-500">{s.student_id} · {s.email}</span></button>)}</div>}
        <p className="text-xs text-gray-500">You can select a match or submit an exact student email or ID.</p>
      </form>
    </Modal>
  </>;
}

function StudentProgress() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/submissions/my').then(({ data: result }) => setData(result)).catch((e) => toast.error(errorMessage(e))).finally(() => setLoading(false)); }, []);
  if (loading) return <><PageHeader title="Progress" subtitle="Your assignment completion and submission history." /><Skeleton /></>;
  if (!data) return <EmptyState title="Progress could not be loaded" description="Refresh the page to try again." />;
  const badges = [
    { id: 'first-submission', name: 'First Submission', description: 'Confirm your first submission.', icon: CheckCircle2 },
    { id: 'on-time-streak', name: 'On-Time Streak', description: 'Confirm at least three submissions on time.', icon: Activity },
    { id: 'group-contributor', name: 'Group Contributor', description: 'Contribute to a group assignment.', icon: Users },
    { id: 'all-caught-up', name: 'All Caught Up', description: 'Have no outstanding assignments.', icon: Check }
  ];
  return <>
    <PageHeader title="Progress" subtitle="Your assignment completion and submission history." />
    <section className="rounded-lg border border-gray-200 bg-white p-5"><div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold text-gray-900">Overall completion</h2><p className="mt-1 text-xs text-gray-500">{data.summary.confirmed_count} of {data.summary.total_assigned} assignments confirmed</p></div><span className="text-2xl font-semibold tabular-nums text-gray-900">{data.summary.completion_percentage}%</span></div><ProgressBar value={data.summary.completion_percentage} className="mt-4" /></section>
    <section><h2 className="mb-3 text-sm font-semibold text-gray-900">Milestones</h2><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{badges.map((badge) => {
      const earned = data.badges.some((item) => item.id === badge.id); const Icon = badge.icon;
      return <div key={badge.id} className={`rounded-lg border p-4 ${earned ? 'border-teal-200 bg-teal-50' : 'border-gray-200 bg-white'}`}><div className="flex items-center gap-2 text-sm font-medium text-gray-800"><Icon size={16} className={earned ? 'text-teal-700' : 'text-gray-400'} />{badge.name}</div><p className="mt-2 text-xs text-gray-500">{earned ? data.badges.find((item) => item.id === badge.id)?.description : badge.description}</p><p className={`mt-3 text-xs font-medium ${earned ? 'text-teal-800' : 'text-gray-400'}`}>{earned ? 'Earned' : 'Not yet earned'}</p></div>;
    })}</div></section>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-lg border border-gray-200 bg-white p-5"><h2 className="mb-4 text-sm font-semibold text-gray-900">Group Completion Breakdown</h2>{data.groups.length ? data.groups.map((group) => <div key={group.id} className="mb-4 last:mb-0"><div className="mb-2 text-sm text-gray-700">{group.name}</div><ProgressBar value={asPercent(group.confirmed_count, group.total_count)} label={`${group.confirmed_count}/${group.total_count}`} /></div>) : <p className="text-sm text-gray-500">No group activity yet.</p>}</section>
      <section className="rounded-lg border border-gray-200 bg-white p-5"><h2 className="mb-4 text-sm font-semibold text-gray-900">Upcoming Deadlines</h2>{data.upcoming_deadlines.length ? <div className="divide-y divide-gray-100">{data.upcoming_deadlines.map((item) => <Link key={item.assignment_id} to="/student/assignments" className="flex items-center justify-between gap-3 py-3 first:pt-0"><span className="truncate text-sm text-gray-800">{item.title}</span><span className="whitespace-nowrap text-xs tabular-nums text-gray-500">{shortDate(item.due_date)}</span></Link>)}</div> : <p className="text-sm text-gray-500">No upcoming deadlines.</p>}</section>
    </div>
    <section><h2 className="mb-3 text-sm font-semibold text-gray-900">Submission History</h2><div className="overflow-hidden rounded-lg border border-gray-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500"><tr>{['Assignment', 'Group', 'Status', 'Confirmed At', 'Notes'].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-200">{data.history.map((item) => <tr key={item.assignment_id}><td className="px-4 py-3 font-medium text-gray-900">{item.title}</td><td className="px-4 py-3">{item.group_name || '—'}</td><td className="px-4 py-3"><StatusPill status={item.status === 'confirmed' ? 'confirmed' : item.overdue ? 'overdue' : 'pending'} /></td><td className="px-4 py-3 text-xs tabular-nums text-gray-500">{item.confirmed_at ? new Date(item.confirmed_at).toLocaleString() : '—'}</td><td className="max-w-xs truncate px-4 py-3 text-gray-600">{item.notes || '—'}</td></tr>)}</tbody></table></div></div></section>
  </>;
}

function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/admin/analytics/overview').then(({ data: result }) => setData(result)).catch((e) => toast.error(errorMessage(e))).finally(() => setLoading(false)); }, []);
  if (loading) return <><PageHeader title="Overview" subtitle="A current view of class submissions and group progress." /><Skeleton /></>;
  if (!data) return <EmptyState title="Analytics unavailable" description="Could not load the latest class metrics." />;
  const statusData = [
    { name: 'Confirmed', value: Number(data.status_breakdown.confirmed), color: teal },
    { name: 'Pending', value: Number(data.status_breakdown.pending), color: amber },
    { name: 'Overdue', value: Number(data.status_breakdown.overdue), color: rose }
  ];
  const total = statusData.reduce((sum, item) => sum + item.value, 0);
  return <>
    <PageHeader title="Overview" subtitle="A current view of class submissions and group progress." />
    <StatGrid items={[
      { label: 'Total Students', value: data.total_students }, { label: 'Active Groups', value: data.total_groups },
      { label: 'Assignments', value: data.total_assignments }, { label: 'Completion Rate', value: `${data.overall_completion_rate}%`, detail: `${data.total_confirmed_submissions}/${data.total_expected_submissions} confirmed` }
    ]} />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section className="rounded-lg border border-gray-200 bg-white p-5 lg:col-span-2"><h2 className="mb-5 text-sm font-semibold text-gray-900">Submission Completion by Assignment</h2><div className="h-72">
        <Suspense fallback={<ChartSkeleton className="h-full w-full" />}><AssignmentCompletionChart data={data.assignment_completion} /></Suspense></div>
      </section>
      <section className="rounded-lg border border-gray-200 bg-white p-5"><h2 className="text-sm font-semibold text-gray-900">Overall Status Breakdown</h2><Suspense fallback={<ChartSkeleton className="my-2 h-52 w-full" />}><StatusDonutChart data={statusData} total={total} /></Suspense>
        <div className="space-y-2">{statusData.map((item) => <div key={item.name} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-gray-600"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />{item.name}</span><span className="tabular-nums text-gray-700">{item.value} · {total ? Math.round(item.value / total * 100) : 0}%</span></div>)}</div>
      </section>
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-lg border border-gray-200 bg-white p-5"><h2 className="mb-4 text-sm font-semibold text-gray-900">Group Performance</h2><div className="h-56"><Suspense fallback={<ChartSkeleton className="h-full w-full" />}><GroupPerformanceChart data={data.group_performance} /></Suspense></div></section>
      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white"><div className="border-b border-gray-200 px-5 py-4"><h2 className="text-sm font-semibold text-gray-900">Recent Confirmations</h2></div>
        {data.recent_confirmations.length ? <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500"><tr>{['Student', 'Assignment', 'Group', 'Timestamp'].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-200">{data.recent_confirmations.map((row, i) => <tr key={`${row.student}-${i}`}><td className="px-4 py-3 text-gray-800">{row.student}</td><td className="px-4 py-3 text-gray-600">{row.assignment}</td><td className="px-4 py-3 text-gray-600">{row.group_name || '—'}</td><td className="px-4 py-3 text-xs tabular-nums text-gray-500">{new Date(row.confirmed_at).toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-gray-500">No submission confirmations yet.</p>}
      </section>
    </div>
  </>;
}

const blankAssignment = () => ({ title: '', description: '', due_date: '', onedrive_link: '', target_type: 'all', group_ids: [] });
function AdminAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankAssignment());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, g] = await Promise.all([api.get('/assignments'), api.get('/groups')]);
      setAssignments(a.data.assignments); setGroups(g.data.groups);
    } catch (e) { toast.error(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const openCreate = () => { setEditing(null); setForm(blankAssignment()); setError(''); setDrawer(true); };
  const openEdit = (assignment) => {
    setEditing(assignment);
    setForm({ title: assignment.title, description: assignment.description, due_date: toDateTimeLocal(assignment.due_date), onedrive_link: assignment.onedrive_link, target_type: assignment.target_type, group_ids: (assignment.target_groups || []).map((g) => g.id) });
    setError(''); setDrawer(true);
  };
  const save = async (event) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const payload = { ...form, due_date: new Date(form.due_date).toISOString() };
      if (editing) await api.put(`/assignments/${editing.id}`, payload); else await api.post('/assignments', payload);
      toast.success(editing ? 'Assignment updated.' : 'Assignment created.'); setDrawer(false); await load();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    try { await api.delete(`/assignments/${deleting.id}`); toast.success('Assignment deleted.'); setDeleting(null); await load(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const filtered = assignments.filter((a) => {
    const due = new Date(a.due_date) < new Date();
    const matchesTab = filter === 'all' || (filter === 'all_students' && a.target_type === 'all') || (filter === 'specific' && a.target_type === 'specific_groups') || (filter === 'past_due' && due);
    return matchesTab && `${a.title} ${a.description} ${(a.target_groups || []).map((g) => g.name).join(' ')}`.toLowerCase().includes(search.toLowerCase());
  });
  return <>
    <PageHeader title="Assignments" subtitle="Create work, choose target groups, and track confirmation." action={<Button onClick={openCreate}><Plus size={15} />New Assignment</Button>} />
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">{[['all', 'All'], ['all_students', 'All Students'], ['specific', 'Specific Groups'], ['past_due', 'Past Due']].map(([key, title]) => <button key={key} onClick={() => setFilter(key)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${filter === key ? 'border-teal-700 font-medium text-teal-800' : 'border-transparent text-gray-500'}`}>{title}</button>)}</div>
      <div className="relative w-full sm:w-64"><Search size={15} className="absolute left-3 top-2.5 text-gray-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assignments" className="h-9 w-full rounded-md border border-gray-300 pl-9 pr-3 text-sm" /></div>
    </div>
    {loading ? <Skeleton /> : <AssignmentTable assignments={filtered} isAdmin onEdit={openEdit} onDelete={setDeleting} />}
    <Drawer open={drawer} onClose={() => setDrawer(false)} title={editing ? 'Edit Assignment' : 'New Assignment'} footer={<><Button variant="secondary" onClick={() => setDrawer(false)}>Cancel</Button><Button disabled={busy} onClick={() => document.getElementById('assignment-form').requestSubmit()}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Assignment'}</Button></>}>
      <form id="assignment-form" onSubmit={save} className="space-y-4"><ErrorBanner>{error}</ErrorBanner>
        <Field label="Title" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <label className="block text-xs font-medium text-gray-700">Description<textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows="4" className="mt-1.5 min-h-[88px] w-full rounded-md border border-gray-300 px-3 py-2 text-sm" /></label>
        <Field label="Due Date & Time" type="datetime-local" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
        <Field label="OneDrive Submission Link" type="url" required pattern="https://.*" value={form.onedrive_link} onChange={(e) => setForm({ ...form, onedrive_link: e.target.value })} />
        <fieldset><legend className="mb-2 text-xs font-medium text-gray-700">Assign To</legend><div className="grid grid-cols-2 rounded-md border border-gray-200 p-1">
          {[['all', 'All Students'], ['specific_groups', 'Specific Groups']].map(([value, label]) => <button type="button" key={value} onClick={() => setForm({ ...form, target_type: value })} className={`h-8 rounded text-xs font-medium ${form.target_type === value ? 'bg-teal-50 text-teal-800' : 'text-gray-600 hover:bg-gray-50'}`}>{label}</button>)}
        </div></fieldset>
        {form.target_type === 'specific_groups' && <fieldset className="max-h-52 space-y-2 overflow-y-auto rounded-md border border-gray-200 p-3"><legend className="px-1 text-xs font-medium text-gray-700">Select groups</legend>{groups.map((group) => <label key={group.id} className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" className="accent-teal-700" checked={form.group_ids.includes(group.id)} onChange={(e) => setForm({ ...form, group_ids: e.target.checked ? [...form.group_ids, group.id] : form.group_ids.filter((id) => id !== group.id) })} />{group.name}</label>)}{groups.length === 0 && <p className="text-xs text-gray-500">Create a group before assigning to specific groups.</p>}</fieldset>}
      </form>
    </Drawer>
    <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete assignment" footer={<><Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete Assignment</Button></>}>
      <p className="text-sm text-gray-700">Delete <strong>{deleting?.title}</strong>? Its submission records will also be deleted. This cannot be undone.</p>
    </Modal>
  </>;
}

function AssignmentTracking() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('group');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState({});
  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await api.get(`/admin/tracking/assignments/${id}`, { params: { status: status === 'all' ? undefined : status, search } })).data); }
    catch (e) { toast.error(errorMessage(e)); setData(null); } finally { setLoading(false); }
  }, [id, status, search]);
  useEffect(() => { const timer = setTimeout(load, 180); return () => clearTimeout(timer); }, [load]);
  const exportCsv = () => {
    if (!data) return;
    const rows = [['Student ID', 'Name', 'Email', 'Groups', 'Status', 'Confirmed At', 'Notes'], ...data.student_wise.map((s) => [s.student_id, s.full_name, s.email, s.groups.map((g) => g.name).join('; '), s.status, s.confirmed_at || '', s.notes])];
    const csv = rows.map((row) => row.map((field) => `"${String(field ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); link.download = `${data.assignment.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-tracking.csv`; link.click(); URL.revokeObjectURL(link.href);
  };
  if (loading && !data) return <><Link to="/admin/assignments" className="inline-flex items-center gap-2 text-sm text-gray-600"><ArrowLeft size={15} />Back to Assignments</Link><Skeleton /></>;
  if (!data) return <EmptyState title="Tracking data unavailable" description="The assignment may have been deleted, or its data could not be loaded." action={<Link to="/admin/assignments" className="text-sm font-medium text-teal-700">Back to Assignments</Link>} />;
  const assignment = data.assignment;
  const countRows = (group) => `${group.confirmed_members}/${group.total_members}`;
  return <>
    <Link to="/admin/assignments" className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"><ArrowLeft size={15} />Back to Assignments</Link>
    <PageHeader title={assignment.title} subtitle={assignment.description} action={<div className="flex gap-2"><ExternalButton href={assignment.onedrive_link} /><Button variant="secondary" onClick={exportCsv}>Export CSV</Button></div>} />
    <section className="rounded-lg border border-gray-200 bg-white p-4"><div className="mb-2 flex items-center justify-between text-sm"><span className="text-gray-600">Overall completion</span><span className="tabular-nums text-gray-700">{data.counts.confirmed}/{data.counts.total} students confirmed</span></div><ProgressBar value={asPercent(data.counts.confirmed, data.counts.total)} /></section>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-1 border-b border-gray-200">{[['group', 'Group-wise'], ['student', 'Student-wise']].map(([value, label]) => <button key={value} onClick={() => setTab(value)} className={`border-b-2 px-3 py-2 text-sm ${tab === value ? 'border-teal-700 font-medium text-teal-800' : 'border-transparent text-gray-500'}`}>{label}</button>)}</div>
      <div className="flex gap-2"><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"><option value="all">All statuses</option><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="overdue">Overdue</option></select><div className="relative w-56"><Search size={15} className="absolute left-3 top-2.5 text-gray-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students" className="h-9 w-full rounded-md border border-gray-300 pl-9 pr-3 text-sm" /></div></div>
    </div>
    {loading && <div className="text-xs text-gray-500">Updating results…</div>}
    {tab === 'group' ? data.group_wise.length ? <div className="space-y-3">{data.group_wise.map((group) => <section key={group.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <button onClick={() => setExpanded({ ...expanded, [group.id]: !expanded[group.id] })} className="flex w-full items-center gap-4 p-4 text-left hover:bg-gray-50">
        {expanded[group.id] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span className="min-w-32 flex-1 text-sm font-medium text-gray-900">{group.name}</span><span className="hidden text-xs text-gray-500 sm:inline">Leader: {group.leader || '—'}</span>
        <div className="w-40"><ProgressBar value={asPercent(group.confirmed_members, group.total_members)} label={countRows(group)} /></div>
        <StatusPill status={group.confirmed_members === group.total_members && group.total_members > 0 ? 'completed' : group.confirmed_members ? 'in_progress' : 'pending'} />
      </button>
      {expanded[group.id] && <div className="overflow-x-auto border-t border-gray-200"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500"><tr>{['Student ID', 'Name', 'Email', 'Status', 'Confirmed At'].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{group.members.map((member) => <tr key={member.student_id}><td className="px-4 py-3 tabular-nums">{member.student_id}</td><td className="px-4 py-3">{member.full_name}</td><td className="px-4 py-3">{member.email}</td><td className="px-4 py-3"><StatusPill status={member.status} /></td><td className="px-4 py-3 text-xs tabular-nums text-gray-500">{member.confirmed_at ? new Date(member.confirmed_at).toLocaleString() : '—'}</td></tr>)}</tbody></table></div>}
    </section>)}</div> : <EmptyState title="No groups to show" description="This assignment does not target any groups." />
      : data.student_wise.length ? <div className="overflow-hidden rounded-lg border border-gray-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500"><tr>{['Student ID', 'Name', 'Email', 'Group(s)', 'Status', 'Confirmed At', 'Notes'].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-200">{data.student_wise.map((row) => <tr key={row.id}><td className="px-4 py-3 tabular-nums">{row.student_id}</td><td className="px-4 py-3 text-gray-900">{row.full_name}</td><td className="px-4 py-3">{row.email}</td><td className="px-4 py-3">{row.groups.map((g) => g.name).join(', ') || '—'}</td><td className="px-4 py-3"><StatusPill status={row.status} /></td><td className="px-4 py-3 text-xs tabular-nums">{row.confirmed_at ? new Date(row.confirmed_at).toLocaleString() : '—'}</td><td className="max-w-40 truncate px-4 py-3">{row.notes || '—'}</td></tr>)}</tbody></table></div></div> : <EmptyState title="No students match" description="Change the status filter or search terms." />}
  </>;
}

function AdminGroups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { setGroups((await api.get('/groups')).data.groups); } catch (e) { toast.error(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const filtered = groups.filter((g) => `${g.name} ${g.leader_name || ''}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Groups" subtitle="Browse student groups, rosters, and assignment progress." />
    <div className="relative w-full sm:w-72"><Search size={15} className="absolute left-3 top-2.5 text-gray-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search groups" className="h-9 w-full rounded-md border border-gray-300 pl-9 pr-3 text-sm" /></div>
    {loading ? <Skeleton /> : filtered.length ? <div className="overflow-hidden rounded-lg border border-gray-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500"><tr>{['Group Name', 'Leader', 'Members', 'Overall Completion', ''].map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-200">{filtered.map((group) => <tr key={group.id} className="hover:bg-gray-50/60"><td className="px-4 py-3 font-medium text-gray-900">{group.name}</td><td className="px-4 py-3">{group.leader_name || '—'}</td><td className="px-4 py-3 text-right tabular-nums">{group.member_count}</td><td className="px-4 py-3"><ProgressBar value={group.completion_percentage} /></td><td className="px-4 py-3 text-right"><button onClick={async () => { try { setSelected((await api.get(`/groups/${group.id}`)).data.group); } catch (e) { toast.error(errorMessage(e)); } }} className="text-xs font-medium text-teal-700">View roster</button></td></tr>)}</tbody></table></div></div> : <EmptyState title="No groups found" description="No groups match your search." />}
    <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || 'Group roster'}>
      {selected && <div className="space-y-4"><p className="text-sm text-gray-600">{selected.description || 'No description provided.'}</p><div className="divide-y divide-gray-200 rounded-lg border border-gray-200">{selected.members.map((member) => <div key={member.id} className="flex items-center justify-between p-3"><div><div className="text-sm font-medium text-gray-900">{member.full_name}</div><div className="text-xs text-gray-500">{member.email} · {member.student_id}</div></div><span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-700">{member.member_role === 'leader' ? 'Leader' : 'Member'}</span></div>)}</div></div>}
    </Drawer>
  </>;
}

function App() {
  const { user } = useAuth();
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={user ? <Navigate to={roleHome(user)} replace /> : <LoginPage />} />
    <Route path="/register" element={user ? <Navigate to={roleHome(user)} replace /> : <RegisterPage />} />
    <Route element={<Protected role="student" />}>
      <Route path="/student/assignments" element={<StudentAssignments />} />
      <Route path="/student/groups" element={<StudentGroups />} />
      <Route path="/student/progress" element={<StudentProgress />} />
    </Route>
    <Route element={<Protected role="admin" />}>
      <Route path="/admin/dashboard" element={<AdminDashboard />} />
      <Route path="/admin/assignments" element={<AdminAssignments />} />
      <Route path="/admin/assignments/:id/tracking" element={<AssignmentTracking />} />
      <Route path="/admin/groups" element={<AdminGroups />} />
    </Route>
    <Route path="*" element={<RootRedirect />} />
  </Routes>;
}

export default App;
