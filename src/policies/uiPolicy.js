// Centralized UI policy using allow-list semantics with OR-combination across roles
// If any held role allows a capability/section, it is allowed.

// Base policy: everything false by default
const basePolicy = {
  sections: {
    chat: false,
    community: false,
    activities: false,
    surveys: false,
    profile: false,
    calendar: false,
  },
  actions: {
    'action.createActivity': false,
    'action.recommendActivity': false,
    'action.manageAttendance': false,
    'action.updateActivityParticipantStatus': false,
    'action.joinActivity': false,
    'action.viewVolunteerTab': false,
    'action.viewBeneficiarySectionGeneral': false,
    'action.viewBeneficiarySectionInterests': false,
    'action.viewBeneficiarySectionAccessibility': false,
    'action.viewBeneficiarySectionContact': false,
    'action.viewBeneficiaryActivitiesTab': false,
    'action.viewBeneficiarySurveysTab': false,
    'action.viewBeneficiaryCommunities': false,
    'action.viewVolunteerCommunities': false,
  },
};

// Role policies define what each role ALLOWS
const rolePolicies = {
  Volunteer: {
    sections: {
      chat: true,
      community: true,
      activities: true,
      surveys: true,
      profile: true,
      calendar: false,
    },
    actions: {
      'action.createActivity': true,
      'action.recommendActivity': true,
      'action.manageAttendance': true,
      'action.updateActivityParticipantStatus': true,
      'action.joinActivity': false,
      'action.viewVolunteerTab': true,
      'action.viewBeneficiarySectionGeneral': true,
      'action.viewBeneficiarySectionInterests': true,
      'action.viewBeneficiarySectionAccessibility': true,
      'action.viewBeneficiarySectionContact': true,
      'action.viewBeneficiaryActivitiesTab': true,
      'action.viewBeneficiarySurveysTab': true,
      'action.viewBeneficiaryCommunities': true,
      'action.viewVolunteerCommunities': true,
    },
  },
  Coordinator: {
    sections: {
      chat: true,
      community: false,
      activities: false,
      surveys: false,
      profile: true,
      calendar: false,
    },
    actions: {
      'action.createActivity': false,
      'action.recommendActivity': false,
      'action.manageAttendance': false,
      'action.updateActivityParticipantStatus': false,
      'action.joinActivity': false,
      'action.viewVolunteerTab': false,
      'action.viewBeneficiarySectionGeneral': false,
      'action.viewBeneficiarySectionInterests': false,
      'action.viewBeneficiarySectionAccessibility': false,
      'action.viewBeneficiarySectionContact': true,
      'action.viewBeneficiaryActivitiesTab': true,
      'action.viewBeneficiarySurveysTab': true,
      'action.viewBeneficiaryCommunities': true,
      'action.viewVolunteerCommunities': true,
    },
  },
  Manager: {
    sections: {
      chat: true,
      community: false,
      activities: false,
      surveys: false,
      profile: true,
      calendar: false,
    },
    actions: {
      'action.createActivity': false,
      'action.recommendActivity': false,
      'action.manageAttendance': false,
      'action.updateActivityParticipantStatus': false,
      'action.joinActivity': false,
      'action.viewVolunteerTab': false,
      'action.viewBeneficiarySectionGeneral': false,
      'action.viewBeneficiarySectionInterests': false,
      'action.viewBeneficiarySectionAccessibility': false,
      'action.viewBeneficiarySectionContact': true,
      'action.viewBeneficiaryActivitiesTab': true,
      'action.viewBeneficiarySurveysTab': true,
      'action.viewBeneficiaryCommunities': true,
      'action.viewVolunteerCommunities': true,
    },
  },
  Beneficiary: {
    sections: {
      chat: true,
      community: false,
      activities: true,
      surveys: false,
      profile: true,
      calendar: true,
    },
    actions: {
      'action.createActivity': false,
      'action.recommendActivity': false,
      'action.manageAttendance': false,
      'action.updateActivityParticipantStatus': false,
      'action.joinActivity': true,
      'action.viewVolunteerTab': false,
      'action.viewBeneficiarySectionGeneral': false,
      'action.viewBeneficiarySectionInterests': false,
      'action.viewBeneficiarySectionAccessibility': false,
      'action.viewBeneficiarySectionContact': true,
      'action.viewBeneficiaryActivitiesTab': true,
      'action.viewBeneficiarySurveysTab': true,
      'action.viewBeneficiaryCommunities': true,
      'action.viewVolunteerCommunities': true,
    },
  },
  Dynamizer: {
    sections: {
      chat: true,
      community: false,
      activities: true,
      surveys: false,
      profile: true,
      calendar: false,
    },
    actions: {
      'action.createActivity': true,
      'action.recommendActivity': false,
      'action.manageAttendance': true,
      'action.updateActivityParticipantStatus': false,
      'action.joinActivity': false,
      'action.viewVolunteerTab': false,
      'action.viewBeneficiarySectionGeneral': false,
      'action.viewBeneficiarySectionInterests': false,
      'action.viewBeneficiarySectionAccessibility': false,
      'action.viewBeneficiarySectionContact': true,
      'action.viewBeneficiaryActivitiesTab': false,
      'action.viewBeneficiarySurveysTab': false,
      'action.viewBeneficiaryCommunities': true,
      'action.viewVolunteerCommunities': true,
    },
  },
};

const mergeAllow = (a, b) => {
  const out = { sections: {}, actions: {} };
  const secKeys = new Set([...Object.keys(a.sections), ...Object.keys(b.sections)]);
  const actKeys = new Set([...Object.keys(a.actions), ...Object.keys(b.actions)]);
  secKeys.forEach((k) => { out.sections[k] = !!(a.sections[k] || b.sections[k]); });
  actKeys.forEach((k) => { out.actions[k] = !!(a.actions[k] || b.actions[k]); });
  return out;
};

export const buildPolicyForRoles = (roles) => {
  if (!Array.isArray(roles)) return { ...basePolicy };
  return roles.reduce((acc, role) => {
    const delta = rolePolicies[role] || {};
    const sections = mergeAllow({ sections: acc.sections, actions: {} }, { sections: delta.sections || {}, actions: {} }).sections;
    const actions = mergeAllow({ sections: {}, actions: acc.actions }, { sections: {}, actions: delta.actions || {} }).actions;
    return { sections, actions };
  }, JSON.parse(JSON.stringify(basePolicy)));
};

export const canByPolicy = (policy, key) => {
  if (!policy) return false;
  if (key.startsWith('section.')) {
    const section = key.split('.')[1];
    return !!policy.sections[section];
  }
  return !!policy.actions[key];
};

export default {
  buildPolicyForRoles,
  canByPolicy,
};



