import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiPlus, FiSave, FiTrash2 } from 'react-icons/fi';
import AdminPageHeader from '../../../components/admin/AdminPageHeader/AdminPageHeader';
import ImageUploader from '../../../components/admin/ImageUploader/ImageUploader';
import SeoPanel from '../../../components/admin/SeoPanel/SeoPanel';
import EmptyState from '../../../components/EmptyState/EmptyState';
import Loader from '../../../components/Loader/Loader';
import { useAdminData } from '../../../hooks/useAdminData';
import { USE_MOCK } from '../../../services/http';
import { productService } from '../../../services/productService';
import { seoService } from '../../../services/growthService';
import { analyzeSeo } from '../../../utils/seoAnalysis';
import './Seo.css';

const TABS = [['overview', 'Product scores'], ['general', 'Titles & sharing'], ['pages', 'Pages'], ['redirects', 'Redirects']];

const SeoAdmin = () => {
  const { data, loading, setData } = useAdminData(async () => {
    const [seo, products] = await Promise.all([seoService.get(), productService.list({ admin: true })]);
    return { ...seo, products: products.filter((p) => p.status === 'published') };
  }, []);
  const [form, setForm] = useState(null);
  const [tab, setTab] = useState('overview');
  const [page, setPage] = useState('/');
  const [redirect, setRedirect] = useState({ from: '', to: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm((f) => f || { ...data.settings, socialProfiles: data.settings.socialProfiles.join('\n') });
  }, [data]);

  if (loading || !form) return <Loader />;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const titleFor = (tpl, title) => tpl.replaceAll('%title%', title).replaceAll('%sep%', form.separator).replaceAll('%sitename%', form.siteName);

  const save = async () => {
    setSaving(true);
    try {
      const next = await seoService.save({ ...form, socialProfiles: form.socialProfiles.split('\n').map((s) => s.trim()).filter(Boolean) });
      setData({ ...data, ...next });
      toast.success('SEO settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addRedirect = async (e) => {
    e.preventDefault();
    try {
      const doc = await seoService.addRedirect(redirect);
      setData({ ...data, redirects: [doc, ...data.redirects] });
      setRedirect({ from: '', to: '' });
      toast.success('Redirect added');
    } catch (err) {
      toast.error(err.message);
    }
  };
  const removeRedirect = async (r) => {
    await seoService.removeRedirect(r._id);
    setData({ ...data, redirects: data.redirects.filter((x) => x._id !== r._id) });
  };

  const text = (key, label, hint) => (
    <div className="form-group">
      <label htmlFor={`seo-${key}`}>{label}</label>
      <input id={`seo-${key}`} className="input" value={form[key]} onChange={(e) => set(key, e.target.value)} />
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );

  const scored = data.products
    .map((p) => ({
      ...p,
      seo: analyzeSeo({
        keyphrase: p.focusKeyphrase, title: titleFor(form.productTitle, p.seoTitle || p.name), description: p.seoDescription || p.description.slice(0, 158), slug: p.slug, content: p.description,
        images: (p.images || []).map((_, i) => ({ alt: p.imageAlts?.[i] })),
      }),
    }))
    .sort((a, b) => ['bad', 'ok', 'good'].indexOf(a.seo.overall) - ['bad', 'ok', 'good'].indexOf(b.seo.overall));
  const count = (s) => scored.filter((p) => p.seo.overall === s).length;

  const pageInfo = data.pageDefaults.find((p) => p.path === page);
  const own = form.pages[page] || {};
  const isHome = page === '/';

  return (
    <div className="seo-admin">
      <AdminPageHeader title="SEO" subtitle="How your shop appears in Google and when links are shared.">
        <a className="btn btn-light btn-sm" href={`${data.siteUrl}/sitemap.xml`} target="_blank" rel="noreferrer">View sitemap</a>
        {['general', 'pages'].includes(tab) && <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}><FiSave /> {saving ? 'Saving…' : 'Save'}</button>}
      </AdminPageHeader>

      {data.settings.hideFromSearch && <p className="seo-admin__warning" role="alert">The whole website is hidden from Google. Change this under “Titles &amp; sharing”.</p>}

      <div className="seo-admin__tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'is-active' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'overview' && (
        <>
          <p className="seo-admin__summary">{count('good')} good · {count('ok')} OK · {count('bad')} need work. Open a product to see its checks.</p>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Product</th><th>Focus keyphrase</th><th>Score</th><th>First thing to fix</th></tr></thead>
              <tbody>
                {scored.map((p) => (
                  <tr key={p._id}>
                    <td><Link to={`/admin/products/${p._id}/edit`}><strong>{p.name}</strong></Link></td>
                    <td>{p.focusKeyphrase || '—'}</td>
                    <td><span className={`seo-panel__dot is-${p.seo.overall}`} aria-hidden="true" /> {{ good: 'Good', ok: 'OK', bad: 'Needs work' }[p.seo.overall]}</td>
                    <td className="text-muted">{(p.seo.checks.find((c) => c.score === 'bad') || p.seo.checks.find((c) => c.score === 'ok'))?.text || 'Nothing'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'general' && (
        <div className="seo-admin__grid">
          <section className="card">
            <h3 className="card-title">Titles</h3>
            <div className="form-row">
              {text('siteName', 'Site name')}
              <div className="form-group">
                <label htmlFor="seo-sep">Separator</label>
                <select id="seo-sep" className="select" value={form.separator} onChange={(e) => set('separator', e.target.value)}>
                  {['|', '–', '—', '·', '»'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            {text('homeTitle', 'Homepage title')}
            {text('productTitle', 'Product title pattern', `Example: ${titleFor(form.productTitle, 'Red Rose')}`)}
            {text('categoryTitle', 'Category title pattern', `Example: ${titleFor(form.categoryTitle, 'Bouquets')}`)}
            {text('pageTitle', 'Page title pattern', 'Use %title%, %sep% and %sitename%.')}
          </section>
          <section className="card">
            <h3 className="card-title">Sharing &amp; search</h3>
            <div className="form-group">
              <label htmlFor="seo-desc">Default description</label>
              <textarea id="seo-desc" className="textarea" rows={3} maxLength={320} value={form.defaultDescription} onChange={(e) => set('defaultDescription', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Default sharing image (WhatsApp, Facebook), ideally 1200 × 630</label>
              <ImageUploader multiple={false} images={form.defaultImage ? [{ url: form.defaultImage, alt: '' }] : []} onChange={(imgs) => set('defaultImage', imgs[0]?.url || '')} />
            </div>
            <div className="form-group">
              <label htmlFor="seo-social">Social profiles</label>
              <textarea id="seo-social" className="textarea" rows={3} placeholder="https://www.facebook.com/your-page" value={form.socialProfiles} onChange={(e) => set('socialProfiles', e.target.value)} />
              <span className="field-hint">One address per line. Instagram is taken from Settings.</span>
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={form.hideFromSearch} onChange={(e) => set('hideFromSearch', e.target.checked)} /> Hide the whole website from Google
            </label>
          </section>
        </div>
      )}

      {tab === 'pages' && (
        <section className="card">
          <div className="form-group">
            <label htmlFor="seo-page">Page</label>
            <select id="seo-page" className="select" value={page} onChange={(e) => setPage(e.target.value)}>
              {data.pageDefaults.map((p) => <option key={p.path} value={p.path}>{p.title} ({p.path})</option>)}
            </select>
          </div>
          <SeoPanel
            key={page}
            value={{ title: own.title || '', description: own.description || '', keyphrase: own.focusKeyphrase || '', noindex: !!own.noindex }}
            onChange={(v) => set('pages', { ...form.pages, [page]: { ...own, title: v.title, description: v.description, focusKeyphrase: v.keyphrase, noindex: v.noindex } })}
            fallback={{ title: isHome ? form.homeTitle : pageInfo.title, description: pageInfo.description || form.defaultDescription }}
            suffix={isHome ? '' : titleFor(form.pageTitle, '')}
            url={`${data.siteUrl}${page}`}
          />
        </section>
      )}

      {tab === 'redirects' && (
        <>
          <form className="card seo-admin__redirect" onSubmit={addRedirect}>
            <div className="form-group">
              <label htmlFor="rd-from">Old address</label>
              <input id="rd-from" className="input" placeholder="/old-page" value={redirect.from} onChange={(e) => setRedirect({ ...redirect, from: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="rd-to">New address</label>
              <input id="rd-to" className="input" placeholder="/shop" value={redirect.to} onChange={(e) => setRedirect({ ...redirect, to: e.target.value })} />
            </div>
            <button className="btn btn-primary btn-sm"><FiPlus /> Add</button>
          </form>
          <p className="field-hint seo-admin__summary">When you change the slug of a product or category, its redirect is added here automatically.</p>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Old address</th><th>New address</th><th>Added</th><th></th></tr></thead>
              <tbody>
                {data.redirects.length === 0 && <tr><td colSpan={4} className="text-muted">No redirects yet.</td></tr>}
                {data.redirects.map((r) => (
                  <tr key={r._id}>
                    <td><code>{r.from}</code></td><td><code>{r.to}</code></td><td>{r.auto ? 'Automatically' : 'By hand'}</td>
                    <td><button className="icon-btn danger" onClick={() => removeRedirect(r)} aria-label={`Delete redirect from ${r.from}`}><FiTrash2 /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

const Seo = () => (USE_MOCK ? <EmptyState icon="🔎" title="SEO needs the backend" message="Set VITE_API_URL to use the SEO manager." /> : <SeoAdmin />);

export default Seo;
