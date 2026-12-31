'use client';

import PageHeader from '../../components/PageHeader/PageHeader';
import ProductBrowser from '../../components/ProductBrowser/ProductBrowser';
import './Category.css';

const Category = ({ category, products, filterOptions }) => (
  <div className="category-page">
    <PageHeader title={category.name} subtitle={category.description} breadcrumbs={[{ label: 'Shop', to: '/shop' }, { label: category.name }]} />
    <section className="container category-page__body">
      <ProductBrowser key={category.slug} categorySlug={category.slug} initialProducts={products} filterOptions={filterOptions} />
    </section>
  </div>
);

export default Category;
