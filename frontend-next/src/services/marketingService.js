// Coupons, reviews and enquiries (contact + custom-order requests)
import http from './http';

export const couponService = {
  list: () => http.get('/admin/coupons'),
  validate: (code, subtotal) => http.post('/coupons/validate', { code, subtotal }),
  create: (data, actor) => http.post('/admin/coupons', data),
  update: (id, data, actor) => http.put(`/admin/coupons/${id}`, data),
  remove: (id, actor) => http.delete(`/admin/coupons/${id}`),
};

export const reviewService = {
  forProduct: (productId) => http.get(`/products/${productId}/reviews`),
  list: () => http.get('/admin/reviews'),
  create: (data) => http.post(`/products/${data.productId}/reviews`, data),
  moderate: (id, status, actor) => http.put(`/admin/reviews/${id}`, { status }),
  remove: (id, actor) => http.delete(`/admin/reviews/${id}`),
};

export const enquiryService = {
  create: (data) => http.post('/enquiries', data),
  list: () => http.get('/admin/enquiries'),
  update: (id, data, actor) => http.put(`/admin/enquiries/${id}`, data),
  remove: (id, actor) => http.delete(`/admin/enquiries/${id}`),
};
