import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS, PERMITTED_FIELDS } from './api/endpoints';
import { API_CONFIG } from './api/config';
import { parseVolunteerData, parseSingleVolunteerData } from '../utils/responseParser';
import { handleServiceError } from '../utils/errorHandler';

export const volunteerService = {
  async getVolunteers() {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.VOLUNTEER);
      
      return {
        error: null,
        data: parseVolunteerData(response.data)
      };
    } catch (error) {
      return handleServiceError(error, 'getVolunteers');
    }
  },

  async getVolunteerById(id) {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.VOLUNTEER);
      const volunteer = response.data.message.find(v => v.name === id);
      
      if (!volunteer) {
        return {
          error: 'Volunteer not found',
          data: null
        };
      }
      
      return {
        error: null,
        data: parseSingleVolunteerData(volunteer)
      };
    } catch (error) {
      return handleServiceError(error, 'getVolunteerById');
    }
  }
};