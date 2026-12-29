import { col } from './db.js';

export const audit = async (req, action, entity, entityId = '-', details = '') => {
  await (await col('auditLog')).insertOne({ actor: req.user?.email || 'system', action, entity, entityId: String(entityId), details: String(details).slice(0, 500), at: new Date() });
};
