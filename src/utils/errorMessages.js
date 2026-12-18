export const ERROR_MESSAGES = {
  DEFAULT: 'An unexpected error occurred. Please try again.',
  NETWORK: 'Unable to connect to the server. Please check your internet connection.',
  TIMEOUT: 'The request timed out. Please try again.',
  VALIDATION: {
    MISSING_ID: 'User ID is required.',
    INVALID_ID: 'Invalid user ID format.'
  },
  PARSING: {
    FAILED: 'Failed to parse user data.'
  },
  NOT_FOUND: {
    USER: 'User not found. Please check the ID and try again.',
    BENEFICIARY: 'Beneficiary not found. Please check the ID and try again.',
    VOLUNTEER: 'Volunteer not found. Please check the ID and try again.',
    COORDINATOR: 'Coordinator not found. Please check the ID and try again.',
    GENERIC: 'The requested resource was not found.'
  },
  USER_TYPE: {
    UNKNOWN: 'Unable to determine user type. Please try again.',
    UNSUPPORTED: 'This type of user is not supported.'
  },
  SERVER: 'Server error. Please try again later.',
  RATE_LIMIT: 'Too many requests. Please try again later.'
};