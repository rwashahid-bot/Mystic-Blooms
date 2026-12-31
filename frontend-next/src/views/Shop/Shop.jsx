'use client';

import PageHeader from '../../components/PageHeader/PageHeader';
import ProductBrowser from '../../components/ProductBrowser/ProductBrowser';
import './Shop.css';

const Shop = ({ products, filterOptions }) => {
  return (
    <div className="shop">
      <PageHeader title="Shop Handmade Flowers" subtitle="Every flower is handmade from soft chenille stems — they never wilt." breadcrumbs={[{ label: 'Shop' }]} />
      <section className="container shop__body">
        <ProductBrowser initialProducts={products} filterOptions={filterOptions} />
      </section>
    </div>
  );
};

export default Shop;
