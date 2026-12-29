import http, { USE_MOCK } from './http';
import { fileToDataUrl, shrinkImage } from '../utils/exportCsv';

/** Stores an image and returns its URL (mock mode: a data URL kept in this browser). */
export const uploadImage = async (file) => {
  if (USE_MOCK) return fileToDataUrl(file);
  const blob = await shrinkImage(file);
  const { url } = await http.post('/admin/uploads', blob, { headers: { 'Content-Type': blob.type } });
  return url;
};
