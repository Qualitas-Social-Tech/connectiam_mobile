export const USER_TYPES = {
  BENEFICIARY: 'beneficiary',
  VOLUNTEER: 'volunteer',
  COORDINATOR: 'coordinator'
};

export const getDocTypeFromId = (id) => {
  if (!id) return null;
  
  const patterns = {
    'B': USER_TYPES.BENEFICIARY,
    'V': USER_TYPES.VOLUNTEER,
    'C': USER_TYPES.COORDINATOR
  };
  
  const prefix = id.charAt(0);
  return patterns[prefix] || null;
};