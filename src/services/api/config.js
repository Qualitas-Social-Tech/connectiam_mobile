// Determine if we should use the proxy or direct URL
// During development, use relative paths for proxy to work
const useProxy = import.meta.env.DEV;
const baseURL = useProxy ? '' : import.meta.env.VITE_FRAPPE_API_URL;

const getHostFromApiUrl = () => {
  try {
    if (!import.meta.env.VITE_FRAPPE_API_URL) return window.location.hostname;
    const u = new URL(import.meta.env.VITE_FRAPPE_API_URL);
    return u.hostname;
  } catch (e) {
    return window.location.hostname;
  }
};

export const API_CONFIG = {
  baseURL,
  headers: {
    'Accept': 'application/json',
    Accept: 'application/json',
		'Content-Type': 'application/json; charset=utf-8',
		'X-Frappe-Site-Name': getHostFromApiUrl()
  },
  retry: {
    retries: 3,
    retryDelay: 1000,
    retryCondition: (error) => {
      return error.message === 'Network Error' || error.code === 'ECONNABORTED';
    }
  }
};