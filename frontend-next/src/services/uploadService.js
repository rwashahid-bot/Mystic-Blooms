import http from './http';
import { shrinkImage } from '../utils/exportCsv';

/** Stores an image and returns its URL. */
export const uploadImage = async (file) => {
  const blob = await shrinkImage(file);
  const { url } = await http.post('/admin/uploads', blob, { headers: { 'Content-Type': blob.type } });
  return url;
};
