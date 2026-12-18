import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS, apiMethod } from './api/endpoints';
import { API_CONFIG } from './api/config';
import { parseHobbyData } from '../utils/responseParser';
import { handleServiceError } from '../utils/errorHandler';

export const hobbyService = {
  async getHobbies() {
    try {
      const response = await axiosInstance.get(apiMethod('interests.get_interests'));

      return {
        error: null,
        data: response.data.message
      };
    } catch (error) {
      return handleServiceError(error, 'getHobbies');
    }
  }
};