import { handleServiceError } from '../utils/errorHandler';
import { USER_TYPES, getDocTypeFromId } from './api/userTypes';
import { beneficiaryService } from './beneficiaryService';
import { volunteerService } from './volunteerService';
import { ERROR_MESSAGES } from '../utils/errorMessages';
import { getUserRoles } from '../utils/roleUtils';
import { buildPolicyForRoles, canByPolicy } from '../policies/uiPolicy';

export const userService = {
  async getUserDetails(id) {
    try {
      if (!id) {
        return {
          error: ERROR_MESSAGES.VALIDATION.MISSING_ID,
          data: null
        };
      }

      // Always try beneficiary first
      const beneficiaryResult = await beneficiaryService.getBeneficiaryById(id);

      // If beneficiary lookup succeeded, return immediately
      if (!beneficiaryResult.error) {
        return beneficiaryResult;
      }

      // Only attempt volunteer lookup if current policy allows viewing volunteers
      const roles = getUserRoles();
      const policy = buildPolicyForRoles(roles || []);
      if (!canByPolicy(policy, 'action.viewVolunteerTab')) {
        return beneficiaryResult; // Respect policy, don't query volunteer endpoint
      }

      const volunteerResult = await volunteerService.getVolunteerById(id);

      if (!volunteerResult.error) {
        return volunteerResult;
      }

      // If all attempts failed, return a generic error
      return {
        error: ERROR_MESSAGES.NOT_FOUND.USER,
        data: null
      };
    } catch (error) {
      return handleServiceError(error, 'getUserDetails');
    }
  }
};