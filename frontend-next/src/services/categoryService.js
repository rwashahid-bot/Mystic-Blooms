import http from './http';

export const categoryService = {
  list: (params) => http.get('/categories', { params }),
  getBySlug: (slug) => http.get(`/categories/${slug}`),
  create: (data, actor) => http.post('/admin/categories', data),
  update: (id, data, actor) => http.put(`/admin/categories/${id}`, data),
  remove: (id, actor) => http.delete(`/admin/categories/${id}`),
  reorder: (ids, actor) => http.put('/admin/categories/reorder', { ids }),
};
