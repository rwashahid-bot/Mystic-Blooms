import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiEye, FiMousePointer, FiSave, FiSearch, FiShoppingBag, FiTrendingUp, FiUsers, FiZap } from 'react-icons/fi';
import AdminPageHeader from '../../../components/admin/AdminPageHeader/AdminPageHeader';
import BarChart from '../../../components/admin/BarChart/BarChart';
import StatCard from '../../../components/admin/StatCard/StatCard';
import EmptyState from '../../../components/EmptyState/EmptyState';
import Loader from '../../../components/Loader/Loader';
import { useAdminData } from '../../../hooks/useAdminData';
import { useAsync } from '../../../hooks/useAsync';
import { USE_MOCK } from '../../../services/http';
import { googleService } from '../../../services/growthService';
import { formatDate } from '../../../utils/format';
import './Google.css';

const n = (v) => Number(v || 0).toLocaleString('en-PK');
const change = (now, before) => (before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}% vs previous period` : 'No earlier data');

const TopTable = ({ title, head, rows }) => (
  <section className="card">
    <h3 className="card-title">{title}</h3>
    {rows.length === 0 ? <p className="text-muted">No data for this period.</p> : (
      <div className="table-wrap">
        <table className="table">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i ? '' : 'google-admin__label'}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    )}
  </section>
);

const Reports = ({ days }) => {
  const { data, loading, error, reload } = useAsync(() => googleService.report(days), [days]);
  if (loading) return <Loader text="Asking Google…" />;
  if (error) return <EmptyState icon="🥀" title="Reports could not be loaded" message={error} actionText="Try again" onAction={reload} />;
  const { analytics: a, search: s } = data;
  return (
    <>
      <h2 className="google-admin__heading">Visitors (Analytics)</h2>
      {!a.ready && <p className="card text-muted">Not connected yet. Follow the steps under Setup.</p>}
      {a.error && <p className="card text-danger" role="alert">{a.error}</p>}
      {a.data && (
        <>
          <div className="google-admin__stats">
            <StatCard icon={FiUsers} label="Visitors" value={n(a.data.current.users)} hint={change(a.data.current.users, a.data.previous.users)} />
            <StatCard icon={FiTrendingUp} label="Visits" value={n(a.data.current.sessions)} hint={change(a.data.current.sessions, a.data.previous.sessions)} tone="info" />
            <StatCard icon={FiEye} label="Page views" value={n(a.data.current.views)} hint={change(a.data.current.views, a.data.previous.views)} tone="warning" />
            <StatCard icon={FiShoppingBag} label="Purchases" value={n(a.data.current.purchases)} hint={change(a.data.current.purchases, a.data.previous.purchases)} tone="success" />
          </div>
          {days !== '90' && <section className="card google-admin__chart"><h3 className="card-title">Visitors per day</h3><BarChart data={a.data.byDay.map((d) => ({ ...d, label: formatDate(d.label, { year: undefined }) }))} /></section>}
          <div className="google-admin__grid">
            <TopTable title="Most viewed pages" head={['Page', 'Views']} rows={a.data.pages.map((p) => [p.label, n(p.value)])} />
            <TopTable title="Where visitors come from" head={['Source', 'Visits']} rows={a.data.channels.map((p) => [p.label, n(p.value)])} />
          </div>
        </>
      )}

      <h2 className="google-admin__heading">Google Search (Search Console)</h2>
      {!s.ready && <p className="card text-muted">Not connected yet. Follow the steps under Setup.</p>}
      {s.error && <p className="card text-danger" role="alert">{s.error}</p>}
      {s.data && (
        <>
          <div className="google-admin__stats">
            <StatCard icon={FiMousePointer} label="Clicks from Google" value={n(s.data.current.clicks)} hint={change(s.data.current.clicks, s.data.previous.clicks)} />
            <StatCard icon={FiSearch} label="Times shown" value={n(s.data.current.impressions)} hint={change(s.data.current.impressions, s.data.previous.impressions)} tone="info" />
            <StatCard icon={FiTrendingUp} label="Click rate" value={`${(s.data.current.ctr * 100).toFixed(1)}%`} hint={`Average position ${s.data.current.position.toFixed(1)}`} tone="success" />
          </div>
          <div className="google-admin__grid">
            <TopTable title="What people searched" head={['Search', 'Clicks', 'Shown', 'Position']} rows={s.data.queries.map((q) => [q.label, n(q.clicks), n(q.impressions), q.position.toFixed(1)])} />
            <TopTable title="Pages in Google" head={['Page', 'Clicks', 'Shown', 'Position']} rows={s.data.pages.map((q) => [q.label.replace(/^https?:\/\/[^/]+/, '') || '/', n(q.clicks), n(q.impressions), q.position.toFixed(1)])} />
          </div>
        </>
      )}
    </>
  );
};

const PageSpeed = () => {
  const [path, setPath] = useState('/');
  const [strategy, setStrategy] = useState('mobile');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const run = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setResult(await googleService.pageSpeed(path, strategy));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card">
      <h3 className="card-title">Speed test (PageSpeed Insights)</h3>
      <form className="google-admin__speed" onSubmit={run}>
        <input className="input" value={path} onChange={(e) => setPath(e.target.value)} aria-label="Page to test" />
        <select className="select" value={strategy} onChange={(e) => setStrategy(e.target.value)} aria-label="Device"><option value="mobile">Mobile</option><option value="desktop">Desktop</option></select>
        <button className="btn btn-primary btn-sm" disabled={busy}><FiZap /> {busy ? 'Testing, up to a minute…' : 'Run test'}</button>
      </form>
      {result && (
        <>
          <p className="field-hint">{result.url} · {result.strategy}</p>
          <div className="google-admin__scores">
            {Object.entries(result.scores).map(([k, v]) => <div key={k} className={v >= 90 ? 'is-good' : v >= 50 ? 'is-ok' : 'is-bad'}><strong>{v}</strong><span>{k}</span></div>)}
          </div>
          <dl className="google-admin__metrics">{Object.entries(result.metrics).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </>
      )}
    </section>
  );
};

const Setup = ({ data, onSaved }) => {
  const [form, setForm] = useState(data.settings);
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(data.settings), [data]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      onSaved(await googleService.save(form));
      toast.success('Google settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };
  const field = (key, label, placeholder, hint) => (
    <div className="form-group">
      <label htmlFor={`g-${key}`}>{label}</label>
      <input id={`g-${key}`} className="input" placeholder={placeholder} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      <span className="field-hint">{hint}</span>
    </div>
  );

  return (
    <form className="google-admin__grid" onSubmit={save}>
      <section className="card">
        <h3 className="card-title">1. Count visitors</h3>
        {field('ga4MeasurementId', 'Analytics measurement ID', 'G-XXXXXXXXXX', 'Google Analytics → Admin → Data streams → your website.')}
        {field('gtmId', 'Tag Manager container (optional)', 'GTM-XXXXXXX', 'Leave empty unless you use Tag Manager. Do not add the same Analytics ID in both places, or visits count twice.')}
        {field('siteVerification', 'Search Console verification', '<meta name="google-site-verification" …>', 'Search Console → Add property → URL prefix → HTML tag. Paste the whole tag, save, then press Verify there.')}
      </section>
      <section className="card">
        <h3 className="card-title">2. Show reports on this page</h3>
        {field('ga4PropertyId', 'Analytics property ID', '123456789', 'Google Analytics → Admin → Property details (only digits).')}
        {field('searchConsoleSite', 'Search Console property', `${data.siteUrl}/`, 'Exactly as in Search Console: https://your-site.com/ or sc-domain:your-site.com')}
        {data.connected ? (
          <p className="google-admin__note">Service account connected. Give this address <strong>Viewer</strong> access in Analytics and add it as a user in Search Console:<br /><code>{data.serviceAccount}</code></p>
        ) : (
          <p className="google-admin__note">Reports also need a Google service account key on the server (GOOGLE_CLIENT_EMAIL and GOOGLE_PRIVATE_KEY). The steps are in backend/README.md.</p>
        )}
        <button className="btn btn-primary" disabled={saving}><FiSave /> {saving ? 'Saving…' : 'Save'}</button>
      </section>
    </form>
  );
};

const GoogleAdmin = () => {
  const { data, loading, setData } = useAdminData(() => googleService.get(), []);
  const [days, setDays] = useState('28');
  const [tab, setTab] = useState('reports');
  if (loading) return <Loader />;
  return (
    <div className="google-admin">
      <AdminPageHeader title="Google" subtitle="Analytics, Search Console and page speed in one place.">
        {tab === 'reports' && (
          <select className="select google-admin__days" value={days} onChange={(e) => setDays(e.target.value)} aria-label="Period">
            <option value="7">Last 7 days</option><option value="28">Last 28 days</option><option value="90">Last 90 days</option>
          </select>
        )}
      </AdminPageHeader>
      <div className="seo-admin__tabs" role="tablist">
        {[['reports', 'Reports'], ['speed', 'Speed'], ['setup', 'Setup']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-active' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'reports' && <Reports days={days} />}
      {tab === 'speed' && <PageSpeed />}
      {tab === 'setup' && <Setup data={data} onSaved={setData} />}
    </div>
  );
};

const Google = () => (USE_MOCK ? <EmptyState icon="📈" title="Google needs the backend" message="Set VITE_API_URL to connect Analytics and Search Console." /> : <GoogleAdmin />);

export default Google;
