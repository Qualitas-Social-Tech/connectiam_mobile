import { parseBeneficiaryData, parseVolunteerData } from '../../../utils/responseParser';
import { USER_TYPES } from '../userTypes';

export const parseUserData = (data, type) => {
  if (!data) return null;

  switch (type) {
    case USER_TYPES.BENEFICIARY:
      return {
        ...parseBeneficiaryData([data])[0],
        type: USER_TYPES.BENEFICIARY
      };
    case USER_TYPES.VOLUNTEER:
      return {
        ...parseVolunteerData([data])[0],
        type: USER_TYPES.VOLUNTEER
      };
    default:
      return null;
  }
};