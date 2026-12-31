import { useAsync } from './useAsync';

/** useAsync for admin pages: a failed first load goes to the ErrorBoundary in AdminLayout. */
export const useAdminData = (fn, deps) => {
  const result = useAsync(fn, deps);
  if (result.error && !result.data) throw Object.assign(new Error(result.error), { isApiError: true });
  return result;
};
