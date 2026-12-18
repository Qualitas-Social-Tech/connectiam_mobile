import { ERROR_MESSAGES } from './errorMessages';
import { getDocTypeFromId } from '../services/api/userTypes';

const getNotFoundMessage = (error) => {
  const errorMessage = error.response?.data?._server_messages;
  if (!errorMessage) return ERROR_MESSAGES.NOT_FOUND.GENERIC;

  try {
    const parsedMessage = JSON.parse(errorMessage);
    const messageObj = JSON.parse(parsedMessage[0]);
    const message = messageObj.message;

    if (message.includes('Beneficiary')) return ERROR_MESSAGES.NOT_FOUND.BENEFICIARY;
    if (message.includes('Volunteer')) return ERROR_MESSAGES.NOT_FOUND.VOLUNTEER;
    if (message.includes('Coordinator')) return ERROR_MESSAGES.NOT_FOUND.COORDINATOR;
    
    return ERROR_MESSAGES.NOT_FOUND.USER;
  } catch {
    return ERROR_MESSAGES.NOT_FOUND.GENERIC;
  }
};

export const createErrorResponse = (error) => {
  // Not Found errors
  if (error.response?.status === 404) {
    return {
      error: getNotFoundMessage(error),
      data: null,
      retryable: false
    };
  }

  // Network errors
  if (error.message === 'Network Error') {
    return {
      error: ERROR_MESSAGES.NETWORK,
      data: null,
      retryable: true
    };
  }

  // Timeout errors
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return {
      error: ERROR_MESSAGES.TIMEOUT,
      data: null,
      retryable: true
    };
  }

  // Rate limiting
  if (error.response?.status === 429) {
    return {
      error: ERROR_MESSAGES.RATE_LIMIT,
      data: null,
      retryable: true
    };
  }

  // Permission errors
  if (error.response?.status === 403) {
    console.error('Permission Error:', error.response?.data);
    
    // Check if the error is related to a whitelisting issue
    if (error.response?.data?.exception?.includes('is not whitelisted')) {
      return {
        error: 'You do not have permission to access this resource. The API endpoint may not be properly whitelisted.',
        data: null,
        retryable: false
      };
    }
    
    return {
      error: 'You do not have permission to access this resource.',
      data: null,
      retryable: false
    };
  }

  // Server errors
  if (error.response?.status >= 500) {
    return {
      error: ERROR_MESSAGES.SERVER,
      data: null,
      retryable: true
    };
  }

  return {
    error: error.response?.data?.message || error.message || ERROR_MESSAGES.DEFAULT,
    data: null,
    retryable: false
  };
};

export const handleServiceError = (error, context) => {
  const errorResponse = createErrorResponse(error);
  
  console.error(`Error in ${context}:`, {
    message: error.message,
    response: error.response?.data,
    retryCount: error.config?.retryCount,
    retryable: errorResponse.retryable
  });
  
  return errorResponse;
};