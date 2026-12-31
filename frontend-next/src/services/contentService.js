// Store settings + CMS content (draft / published with basic revision history)
import http from './http';

export const contentService = {
  getSettings: () => http.get('/settings'),
  updateSettings: (data, actor) => http.put('/admin/settings', data),
  getCms: () => http.get('/cms'),
  getCmsAdmin: () => http.get('/admin/cms'),
  saveDraft: (draft, actor) => http.put('/admin/cms/draft', draft),
  publish: (draft, actor) => http.post('/admin/cms/publish', draft),
  restore: (index, actor) => http.post(`/admin/cms/revisions/${index}/restore`),
};
