import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS, apiMethod } from './api/endpoints';
import { parseActivityData, parseSingleActivityData } from '../utils/responseParser';
import { handleServiceError } from '../utils/errorHandler';

import { authService } from './authService';
import { TrashIcon } from '@heroicons/vue/24/outline';

export const activityService = {
  async getActivities() {
    try {
      const session = authService.getStoredSession();
      const activitiesResponse = await axiosInstance.get(API_ENDPOINTS.ACTIVITY);
      
      const activities = parseActivityData(activitiesResponse.data);
      
      return {
        error: null,
        data: activities
      };
    } catch (error) {
      return handleServiceError(error, 'getActivities');
    }
  },

  async getActivityById(id) {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.ACTIVITY);
      const activity = response.data.message.find(a => a.name === id);
      
      if (!activity) {
        return {
          error: 'Activity not found',
          data: null
        };
      }

      return {
        error: null,
        data: parseSingleActivityData(activity)
      };
    } catch (error) {
      return handleServiceError(error, 'getActivityById');
    }
  },

  async getActivityParticipants(activityId) {
    try {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.ACTIVITY_PARTICIPANTS}?activity_id=${activityId}`
      );
      
      if (!response.data?.message) {
        return {
          error: 'No participants data received',
          data: []
        };
      }

      const participants = response.data.message.map(participant => ({
        id: participant.name,
        name: participant.beneficiary.beneficiary_name,
        nickname: participant.beneficiary.nickname,
        status: participant.status,
        age: participant.beneficiary.age,
        gender: participant.beneficiary.gender,
        image_url: participant.image_url || null
      }));

      return {
        error: null,
        data: participants
      };
    } catch (error) {
      return handleServiceError(error, 'getActivityParticipants');
    }
  },

  async addParticipant(activityId, { beneficiary, status }) {
    try {
      const response = await axiosInstance.post(`${API_ENDPOINTS.BENEFICIARY_ACTIVITY}`, {
        activity: activityId,
        beneficiary,
        status
      });
      
      return {
        error: null,
        data: response.data
      };
    } catch (error) {
      return handleServiceError(error, 'addParticipant');
    }
  },

  async updateParticipantStatus(id, status) {
    try {
      // Update the status using the record name
      await axiosInstance.put(`/api/resource/Beneficiary_Activity/${id}`, {
        status: status
      });

      return { error: null };
    } catch (error) {
      return handleServiceError(error, 'updateParticipantStatus');
    }
  },

  async getCandidateActivities(beneficiaryId) {
    try {
      const response = await axiosInstance.get(
        API_ENDPOINTS.CANDIDATE_ACTIVITIES + `?beneficiary_id=${beneficiaryId}`
      );
      
      if (!response.data?.message) {
        return {
          error: 'No activities data received',
          data: []
        };
      }
      
      return {
        error: null,
        data: response.data.message || []
      };
    } catch (error) {
      return handleServiceError(error, 'getCandidateActivities');
    }
  },

  async getBeneficiaryAssignedActivities(beneficiaryId) {
    try {
      const response = await axiosInstance.get(
        apiMethod('beneficiary_activity_api.get_beneficiary_assigned_activities'),
        { params: { beneficiary_id: beneficiaryId } }
      );
      
      return {
        error: null,
        data: response.data.message || []
      };
    } catch (error) {
      return handleServiceError(error, 'getBeneficiaryAssignedActivities');
    }
  },

  async getActivityFormOptions() {
    try {
      const response = await axiosInstance.get(apiMethod('activity_api.get_activity_form_options'));
      return {
        error: null,
        data: response.data.message
      };
    } catch (error) {
      return handleServiceError(error, 'getActivityFormOptions');
    }
  },

  async createActivity(data) {
    try {
      const formattedData = { ...data };

      // Format phone number if present
      if (formattedData.contact_phone) {
        // Remove all non-digit characters and ensure exactly 9 digits
        const phoneDigits = formattedData.contact_phone.replace(/\D/g, '');
        // Only keep the last 9 digits if longer
        formattedData.contact_phone = phoneDigits.slice(-9);
      }

      const response = await axiosInstance.post(API_ENDPOINTS.CREATE_ACTIVITY, {
        ...formattedData
      });
      
      if (response.data.exception) {
        const errorMessage = response.data.exception.split(': ')[1] || 'Failed to create activity';
        return {
          error: errorMessage,
          data: null
        };
      }
      
      return {
        error: null,
        data: response.data
      };
    } catch (error) {
      return handleServiceError(error, 'createActivity');
    }
  },

  async deleteActivity(activityId) {
    try {
      const response = await axiosInstance.delete(
        `${API_ENDPOINTS.DELETE_ACTIVITY}?activity_id=${activityId}`
      );
      
      return {
        error: null,
        data: response.data
      };
    } catch (error) {
      return handleServiceError(error, 'deleteActivity');
    }
  },

  async getActivityBlueprints() {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.ACTIVITY_BLUEPRINTS);
      
      if (!response.data?.message?.data) {
        return {
          error: 'No blueprints data received',
          data: []
        };
      }
      
      return {
        error: null,
        data: response.data.message.data || []
      };
    } catch (error) {
      return handleServiceError(error, 'getActivityBlueprints');
    }
  }
  ,

  async getActivityStatusOptions() {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.ACTIVITY_STATUS_OPTIONS);
      const options = Array.isArray(response?.data?.message)
        ? response.data.message
        : [];

      // Normalize to { id, label } expected by UI
      const normalized = options.map((opt) => ({
        id: opt.status,
        label: opt.status_translated || opt.status,
      }));

      return { error: null, data: normalized };
    } catch (error) {
      return handleServiceError(error, 'getActivityStatusOptions');
    }
  }
  ,

  async getAttendanceStatusOptions() {
    try {
      const response = await axiosInstance.get(API_ENDPOINTS.ATTENDANCE_STATUS_OPTIONS);
      const options = Array.isArray(response?.data?.message)
        ? response.data.message
        : [];

      const normalized = options.map((opt) => ({
        id: opt.attendance_status,
        label: opt.attendance_status_translated || opt.attendance_status,
      }));

      return { error: null, data: normalized };
    } catch (error) {
      return handleServiceError(error, 'getAttendanceStatusOptions');
    }
  }
  ,

  async getConfirmedParticipants(activityId) {
    try {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.CONFIRMED_PARTICIPANTS}?activity_id=${encodeURIComponent(activityId)}`
      );
      const participants = Array.isArray(response?.data?.message)
        ? response.data.message
        : [];

      return { error: null, data: participants };
    } catch (error) {
      return handleServiceError(error, 'getConfirmedParticipants');
    }
  }
  ,

  async setAttendanceStatus(beneficiaryActivityId, attendanceStatus) {
    try {
      const response = await axiosInstance.post(API_ENDPOINTS.SET_ATTENDANCE_STATUS, {
        beneficiary_activity_id: beneficiaryActivityId,
        attendance_status: attendanceStatus,
      });
      return { error: null, data: response?.data?.message || response.data };
    } catch (error) {
      return handleServiceError(error, 'setAttendanceStatus');
    }
  }
  ,

  async joinActivity(activityId) {
    try {
      const frappeUserId = await authService.getFrappeUserId();

      const response = await axiosInstance.post(API_ENDPOINTS.JOIN_ACTIVITY, {
        activity_id: activityId,
        frappe_user_id: frappeUserId
      });

      const payload = response?.data?.message || response?.data;

      if (payload?.status === 'error') {
        return {
          error: payload?.message || 'Failed to join activity',
          data: null
        };
      }

      return { error: null, data: payload };
    } catch (error) {
      return handleServiceError(error, 'joinActivity');
    }
  }
};