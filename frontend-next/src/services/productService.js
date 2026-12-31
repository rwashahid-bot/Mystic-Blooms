import http from './http';

export const productService = {
  list: (params) => http.get('/products', { params }),
  getBySlug: (slug) => http.get(`/products/slug/${slug}`),
  getById: (id) => http.get(`/products/${id}`),
  filters: () => http.get('/products/filters'),
  create: (data, actor) => http.post('/admin/products', data),
  update: (id, data, actor) => http.put(`/admin/products/${id}`, data),
  duplicate: (id, actor) => http.post(`/admin/products/${id}/duplicate`),
  remove: (id, actor) => http.delete(`/admin/products/${id}`),
  adjustStock: (id, change, reason, actor) =>
    http.post(`/admin/products/${id}/stock`, { change, reason }),
  inventoryLog: () => http.get('/admin/inventory/log'),
};
