import axiosInstance from './api/axiosInstance';
import { API_ENDPOINTS, apiMethod } from './api/endpoints';
import { handleServiceError } from '../utils/errorHandler';

export const communityAgentService = {
  async getCommunityAgents() {
    try {
      const response = await axiosInstance.get(apiMethod('community_agent_api.get_community_agents'));
      
      return {
        error: null,
        data: response.data.message || []
      };
    } catch (error) {
      return handleServiceError(error, 'getCommunityAgents');
    }
  },

  async getCommunityAgentById(id) {
    try {
      const response = await axiosInstance.get(
        `${apiMethod('community_agent_api.get_community_agents_detail')}?community_agent_name=${id}`
      );
      
      if (!response.data?.message) {
        return {
          error: 'Community agent not found',
          data: null
        };
      }
      
      return {
        error: null,
        data: response.data.message
      };
    } catch (error) {
      return handleServiceError(error, 'getCommunityAgentById');
    }
  }
};