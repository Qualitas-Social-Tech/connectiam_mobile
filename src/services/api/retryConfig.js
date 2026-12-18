export const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 5000,
  backoffFactor: 2,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['Network Error', 'ECONNABORTED', 'ETIMEDOUT']
};

export const shouldRetry = (error, retryCount) => {
  if (retryCount >= RETRY_CONFIG.maxRetries) {
    return false;
  }

  if (error.message && RETRY_CONFIG.retryableErrors.includes(error.message)) {
    return true;
  }

  return error.response && RETRY_CONFIG.retryableStatuses.includes(error.response.status);
};

export const getRetryDelay = (retryCount) => {
  const delay = RETRY_CONFIG.initialDelay * Math.pow(RETRY_CONFIG.backoffFactor, retryCount);
  return Math.min(delay, RETRY_CONFIG.maxDelay);
};