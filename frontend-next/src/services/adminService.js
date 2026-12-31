// Customers, staff & roles, audit log
import http from './http';

export const adminService = {
  customers: () => http.get('/admin/customers'),
  saveCustomerNote: (id, notes, actor) => http.put(`/admin/customers/${id}/notes`, { notes }),
  staff: () => http.get('/admin/staff'),
  createStaff: (data, actor) => http.post('/admin/staff', data),
  updateStaff: (id, data, actor) => http.put(`/admin/staff/${id}`, data),
  removeStaff: (id, actor) => http.delete(`/admin/staff/${id}`),
  auditLog: () => http.get('/admin/audit-log'),
};
