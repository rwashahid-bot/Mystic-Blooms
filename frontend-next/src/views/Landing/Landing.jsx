'use client';

import { Link } from '../../lib/router';
import PageHeader from '../../components/PageHeader/PageHeader';
import SectionHeading from '../../components/SectionHeading/SectionHeading';
import ProductGrid from '../../components/ProductGrid/ProductGrid';
import { landingPages } from '../../data/landingPages';
import { useStore } from '../../context/StoreContext';
import { formatPrice } from '../../utils/format';
import { basePrice } from '../../utils/pricing';
import './Landing.css';

const Landing = ({ path, products }) => {
  const page = landingPages.find((p) => p.path === path);
  const { settings } = useStore();
  const prices = products.filter((p) => p.type !== 'custom').map(basePrice);

  return (
    <div className="landing">
      <PageHeader title={page.title} subtitle={page.subtitle} breadcrumbs={[{ label: page.title }]} />

      <section className="container landing__text">
        {page.text.map((t) => <p key={t}>{t}</p>)}
      </section>

      {products.length > 0 && (
        <section className="container section">
          <SectionHeading title={page.productsTitle} align="left" linkTo="/shop" />
          {page.showPrices && prices.length > 1 && (
            <p className="landing__prices">
              These pieces start from {formatPrice(Math.min(...prices))} and go up to {formatPrice(Math.max(...prices))} before size and wrapping options.
            </p>
          )}
          <ProductGrid products={products} />
        </section>
      )}

      {page.showDelivery && (
        <section className="container landing__text">
          <h2>Delivery fees and times</h2>
          <table>
            <thead><tr><th>City</th><th>Fee</th><th>Working days after dispatch</th></tr></thead>
            <tbody>
              {settings.deliveryZones.map((z) => (
                <tr key={z.city}><td>{z.city === 'Other' ? 'Other cities' : z.city}</td><td>{formatPrice(z.fee)}</td><td>{z.days}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="container landing__text">
        <h2>Good to know</h2>
        {page.faqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
        <div className="landing__actions">
          <Link to="/shop" className="btn btn-primary">Shop all flowers</Link>
          <Link to="/custom-order" className="btn btn-outline">Request a custom order</Link>
        </div>
        <p className="landing__more">
          See also:{' '}
          {landingPages.filter((p) => p.path !== page.path).map((p, i) => (
            <span key={p.path}>{i > 0 && ' · '}<Link to={p.path}>{p.link}</Link></span>
          ))}
        </p>
      </section>
    </div>
  );
};

export default Landing;
