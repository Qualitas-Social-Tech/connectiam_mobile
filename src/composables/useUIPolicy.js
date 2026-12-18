import { computed } from 'vue';
import { getUserRoles } from '../utils/roleUtils';
import { buildPolicyForRoles, canByPolicy } from '../policies/uiPolicy';

export const useUIPolicy = () => {
  const roles = getUserRoles();
  const policy = computed(() => buildPolicyForRoles(roles));

  const can = (key) => canByPolicy(policy.value, key);

  // Field-level gating can be extended here if needed per-resource/field
  const canViewField = (resource, field) => {
    // Default allow; specific roles can be added to policy later if needed
    return true;
  };

  return { policy, can, canViewField };
};

export default useUIPolicy;



