import axiosInstance from './api/axiosInstance';
import { apiMethod } from './api/endpoints';
import { handleServiceError } from '../utils/errorHandler';
import { userService } from './userService';

const SURVEY_ENDPOINTS = {
  ASSIGNED: apiMethod('survey_api.get_assigned_surveys_for_beneficiary'),
  DETAILS: apiMethod('survey_api.get_survey_details'),
  ASSIGN: '/api/resource/Survey_User',
  ALL_AVAILABLE: apiMethod('survey_api.get_surveys_for_beneficiaries')
};

export const surveyService = {
  async getAllAvailableSurveys() {
    try {
      const response = await axiosInstance.get(SURVEY_ENDPOINTS.ALL_AVAILABLE);
      
      return {
        error: null,
        data: response.data.message || []
      };
    } catch (error) {
      return handleServiceError(error, 'getAllAvailableSurveys');
    }
  },

  async getAssignedSurveys(beneficiaryId) {
    try {
      const response = await axiosInstance.get(`${SURVEY_ENDPOINTS.ASSIGNED}?beneficiary_id=${beneficiaryId}`);
      
      return {
        error: null,
        data: response.data.message || []
      };
    } catch (error) {
      return handleServiceError(error, 'getAssignedSurveys');
    }
  },

  async getSurveyDetails(surveyId) {
    try {
      const response = await axiosInstance.get(`${SURVEY_ENDPOINTS.DETAILS}?survey_id=${surveyId}`);
      
      return {
        error: null,
        data: response.data.message || null
      };
    } catch (error) {
      return handleServiceError(error, 'getSurveyDetails');
    }
  },
  
  async getSurveyById(surveyId) {
    try {
      // First try to get all surveys
      const response = await this.getAllAvailableSurveys();
      
      if (response.error) {
        return response;
      }
      
      // Find the specific survey
      const survey = response.data.find(s => s.name === surveyId);
      
      if (!survey) {
        return {
          error: 'Survey not found',
          data: null
        };
      }
      
      return {
        error: null,
        data: survey
      };
    } catch (error) {
      return handleServiceError(error, 'getSurveyById');
    }
  },

  async assignSurvey(beneficiaryId, surveyId) {
    try {
      const response = await axiosInstance.post(SURVEY_ENDPOINTS.ASSIGN, {
        user_doctype: 'Beneficiary',
        user_document: beneficiaryId,
        survey: surveyId
      });
      
      if (response.data?.exception) {
        return {
          error: response.data.exception,
          data: null
        };
      }
      
      return { error: null, data: response.data };
    } catch (error) {
      return handleServiceError(error, 'assignSurvey');
    }
  },
  
  async getUserDetails(userId) {
    return userService.getUserDetails(userId);
  }
};