// SEO manager and Google integration (backend only)
import http from './http';

export const seoService = {
  page: (path) => http.get('/seo/page', { params: { path } }),
  tracking: () => http.get('/seo/tracking'),
  get: () => http.get('/admin/seo'),
  save: (data) => http.put('/admin/seo', data),
  addRedirect: (data) => http.post('/admin/seo/redirects', data),
  removeRedirect: (id) => http.delete(`/admin/seo/redirects/${id}`),
};

export const googleService = {
  get: () => http.get('/admin/google'),
  save: (data) => http.put('/admin/google', data),
  report: (days) => http.get('/admin/google/report', { params: { days } }),
  pageSpeed: (path, strategy) => http.post('/admin/google/pagespeed', { path, strategy }),
};
