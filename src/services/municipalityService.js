import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS } from './api/endpoints';
import { handleServiceError } from '../utils/errorHandler';

export const municipalityService = {
  async getMunicipalities() {
    try {
      const response = await axiosInstance.get('/api/resource/Municipality', {
        params: {
          fields: '["name", "municipi_nom"]',
          limit_page_length: 'None'
        }
      });
      
      if (!response.data?.data) {
        return {
          error: 'No municipalities data received',
          data: []
        };
      }
      
      const municipalities = response.data.data.map(municipality => ({
        municipi_nom: municipality.municipi_nom || municipality.name,
        name: municipality.name
      }));
      
      return { 
        error: null, 
        data: municipalities
      };
    } catch (error) {
      return handleServiceError(error, 'getMunicipalities');
    }
  }
};