import http, { TOKEN_KEY } from './http';

export const authService = {
  login: (email, password, opts) => http.post(opts?.adminOnly ? '/auth/admin/login' : '/auth/login', { email, password }),
  register: (data) => http.post('/auth/register', data),
  me: () => http.get('/auth/me'),
  updateProfile: (id, data) => http.put('/users/me', data),
  changePassword: (id, current, next) => http.put('/users/me/password', { current, next }).then((res) => {
    // Other devices are logged out; this one continues with its new token
    localStorage.setItem(TOKEN_KEY, res.token);
    return res;
  }),
  saveAddress: (userId, address) =>
    address._id ? http.put(`/users/me/addresses/${address._id}`, address) : http.post('/users/me/addresses', address),
  deleteAddress: (userId, addressId) => http.delete(`/users/me/addresses/${addressId}`),
  forgotPassword: (email) => http.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => http.post('/auth/reset-password', { token, password }),
};
