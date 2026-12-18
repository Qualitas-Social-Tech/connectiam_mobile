import { authService } from '../services/authService';

/**
 * Check if the current user has a specific role
 * @param {string} role The role to check for
 * @returns {boolean} True if the user has the specified role
 */
export const hasRole = (role) => {
  const session = authService.getStoredSession();
  if (!session?.bootinfo?.roles) return false;
  
  return session.bootinfo.roles.includes(role);
};

/**
 * Check if the current user has any of the specified roles
 * @param {Array<string>} roles Array of roles to check
 * @returns {boolean} True if the user has any of the roles
 */
export const hasAnyRole = (roles) => {
  const session = authService.getStoredSession();
  if (!session?.bootinfo?.roles) return false;
  
  return roles.some(role => session.bootinfo.roles.includes(role));
};

/**
 * Get all roles for the current user
 * @returns {Array<string>} Array of user roles or empty array
 */
export const getUserRoles = () => {
  const session = authService.getStoredSession();
  return session?.bootinfo?.roles || [];
};

/**
 * Determine the user type based on roles
 * @returns {'volunteer'|'beneficiary'|'coordinator'|'default'} The user type
 */
export const getUserType = () => {
  if (hasRole('Volunteer')) return 'volunteer';
  if (hasRole('Beneficiary')) return 'beneficiary';
  if (hasRole('Coordinator')) return 'coordinator';
  if (hasRole('Manager')) return 'coordinator';
  if (hasRole('Dynamizer')) return 'dynamizer';
  return 'default';
}; 