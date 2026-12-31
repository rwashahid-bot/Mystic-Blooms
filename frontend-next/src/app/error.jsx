'use client';

import EmptyState from '../components/EmptyState/EmptyState';

const ErrorPage = () => (
  <EmptyState icon="🥀" title="We could not load the shop" message="Please check your connection and try again." actionText="Try again" onAction={() => window.location.reload()} />
);

export default ErrorPage;
