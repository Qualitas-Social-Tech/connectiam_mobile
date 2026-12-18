import axiosInstance from '../axiosInstance';
import { ENDPOINT_MAP } from './endpoints';
import { parseUserData } from './parser';
import { ERROR_MESSAGES } from '../../../utils/errorMessages';

export const fetchUserDetails = async (endpoint, id) => {
  try {
    const response = await axiosInstance.get(`${endpoint}/${id}`);
    return { success: true, data: response.data.data };
  } catch (error) {
    return { success: false, error };
  }
};

export const tryFetchUser = async (id, userType) => {
  const endpoint = ENDPOINT_MAP[userType];
  if (!endpoint) {
    return { 
      success: false, 
      error: new Error(ERROR_MESSAGES.USER_TYPE.UNSUPPORTED) 
    };
  }

  const result = await fetchUserDetails(endpoint, id);
  if (result.success) {
    const parsedData = parseUserData(result.data, userType);
    if (!parsedData) {
      return {
        success: false,
        error: new Error(ERROR_MESSAGES.PARSING.FAILED)
      };
    }

    return {
      success: true,
      data: parsedData
    };
  }

  return { success: false, error: result.error };
};