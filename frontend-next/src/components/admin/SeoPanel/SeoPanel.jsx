import { useId } from 'react';
import { analyzeSeo } from '../../../utils/seoAnalysis';
import './SeoPanel.css';

const LABEL = { good: 'Good', ok: 'OK', bad: 'Needs work' };

/**
 * SEO fields with a Google preview and live checks.
 * value: { title, description, keyphrase, noindex }; fallback: what is used when a field is empty.
 */
const SeoPanel = ({ value, onChange, fallback, suffix = '', url, slug, content, images, minWords }) => {
  const id = useId();
  const title = `${value.title || fallback.title}${suffix}`;
  const description = value.description || (fallback.description || '').replace(/\s+/g, ' ').slice(0, 158);
  const { checks, overall } = analyzeSeo({ keyphrase: value.keyphrase, title, description, slug, content, images, minWords });
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div className="seo-panel">
      <div className="form-group">
        <label htmlFor={`${id}k`}>Focus keyphrase</label>
        <input id={`${id}k`} className="input" maxLength={100} placeholder="e.g. chenille rose bouquet" value={value.keyphrase} onChange={set('keyphrase')} />
      </div>
      <div className="form-group">
        <label htmlFor={`${id}t`}>SEO title</label>
        <input id={`${id}t`} className="input" maxLength={120} placeholder={fallback.title} value={value.title} onChange={set('title')} />
        {suffix && <span className="field-hint">“{suffix.trim()}” is added automatically.</span>}
      </div>
      <div className="form-group">
        <label htmlFor={`${id}d`}>Meta description</label>
        <textarea id={`${id}d`} className="textarea" rows={2} maxLength={320} placeholder={(fallback.description || '').slice(0, 158)} value={value.description} onChange={set('description')} />
      </div>

      <div className="seo-panel__preview" aria-label="Google preview">
        <small>{url}</small>
        <strong>{title.length > 60 ? `${title.slice(0, 59)}…` : title}</strong>
        <p>{description.length > 158 ? `${description.slice(0, 157)}…` : description || 'No description yet.'}</p>
      </div>

      <p className="seo-panel__overall"><span className={`seo-panel__dot is-${overall}`} aria-hidden="true" /> SEO score: <strong>{LABEL[overall]}</strong></p>
      <ul className="seo-panel__checks">
        {checks.map((c) => (
          <li key={c.text}><span className={`seo-panel__dot is-${c.score}`} aria-hidden="true" /><span><span className="sr-only">{LABEL[c.score]}: </span>{c.text}</span></li>
        ))}
      </ul>

      <label className="checkbox">
        <input type="checkbox" checked={value.noindex} onChange={set('noindex')} /> Hide this page from Google
      </label>
    </div>
  );
};

export default SeoPanel;
