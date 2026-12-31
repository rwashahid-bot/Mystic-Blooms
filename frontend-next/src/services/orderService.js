import http from './http';

export const orderService = {
  capacity: () => http.get('/orders/capacity'),
  create: (payload) => http.post('/orders', payload),
  track: (orderNumber, phone) => http.post('/orders/track', { orderNumber, phone }),
  mine: (userId) => http.get('/orders/mine'),
  getMine: (userId, id) => http.get(`/orders/mine/${id}`),
  // Admin
  list: (params) => http.get('/admin/orders', { params }),
  getById: (id) => http.get(`/admin/orders/${id}`),
  updateStatus: (id, status, note, actor) => http.put(`/admin/orders/${id}/status`, { status, note }),
  updatePayment: (id, status, actor) => http.put(`/admin/orders/${id}/payment`, { status }),
  addNote: (id, text, actor) => http.post(`/admin/orders/${id}/notes`, { text }),
  updateCourier: (id, courier, actor) => http.put(`/admin/orders/${id}/courier`, courier),
};
