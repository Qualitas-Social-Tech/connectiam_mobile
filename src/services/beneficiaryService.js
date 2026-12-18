import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS, PERMITTED_FIELDS } from './api/endpoints';
import { API_CONFIG } from './api/config';
import { parseBeneficiaryData, parseSingleBeneficiaryData } from '../utils/responseParser';
import { handleServiceError } from '../utils/errorHandler';

export const beneficiaryService = {
  async getBeneficiaries() {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.BENEFICIARY);
      
      return {
        error: null,
        data: parseBeneficiaryData(response.data)
      };
    } catch (error) {
      return handleServiceError(error, 'getBeneficiaries');
    }
  },

  async getBeneficiaryById(id) {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.BENEFICIARY);
      const beneficiary = response.data.message.find(b => b.name === id);
      
      if (!beneficiary) {
        return {
          error: 'Beneficiary not found',
          data: null
        };
      }
      
      return {
        error: null,
        data: parseSingleBeneficiaryData(beneficiary)
      };
    } catch (error) {
      return handleServiceError(error, 'getBeneficiaryById');
    }
  }
};