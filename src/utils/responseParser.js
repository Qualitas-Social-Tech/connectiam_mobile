import { differenceInYears } from 'date-fns';

const calculateAge = (dob) => {
  if (!dob) return null;
  return differenceInYears(new Date(), new Date(dob));
};

export const parseBeneficiaryData = (data) => {
  if (!Array.isArray(data?.message)) {
    console.warn('Expected array of beneficiaries, received:', typeof data);
    return [];
  }

  return data.message.map((beneficiary) =>
    parseSingleBeneficiaryData(beneficiary)
  );
};

export const parseSingleBeneficiaryData = (beneficiary) => {
  if (!beneficiary) return null;

  const age = calculateAge(beneficiary.dob);
  const hobbies = Array.isArray(beneficiary.hobbies) ? beneficiary.hobbies : [];
  const communities = Array.isArray(beneficiary.communities)
    ? beneficiary.communities
    : [];

  return {
    id: beneficiary.name || '',
    name: beneficiary.nickname || beneficiary.name || '',
    program_phase: beneficiary.program_phase || '--',
    email: beneficiary.email || '',
    phone: beneficiary.phone || '',
    mobile: beneficiary.mobile || '',
    dob: beneficiary.dob || null,
    age: age,
    gender: beneficiary.gender || '--',
    gender_name: beneficiary.gender_name || '--',
    marital_status:
      beneficiary.marital_status?.marital_status_display_name || '--',
    municipality: beneficiary.municipality?.municipality_display_name || '--',
    lives_alone: beneficiary.lives_alone || '--',
    difficulties_in_accessing_community_environments:
      beneficiary.difficulties_in_accessing_community_environments || [],
    has_a_smart_device: beneficiary.has_a_smart_device || '--',
    derivation: beneficiary.derivation || '--',
    level_of_education:
      beneficiary.level_of_education?.level_of_education_display_name || '--',
    hobbies: hobbies,
    telegram_chat_url: beneficiary.telegram_chat_url || '',
    user_verification_code: beneficiary.user_verification_code || '',
    type: beneficiary.doctype?.toLowerCase() || 'beneficiary',
    image_url: beneficiary.image_url || null,
    frappe_user: beneficiary.frappe_user || null,
    communities: communities,
  };
};

export const parseVolunteerData = (data) => {
  if (!Array.isArray(data?.message)) {
    console.warn('Expected array of volunteers, received:', typeof data);
    return [];
  }

  return data.message.map((volunteer) => parseSingleVolunteerData(volunteer));
};

export const parseSingleVolunteerData = (volunteer) => {
  if (!volunteer) return null;

  const communities = Array.isArray(volunteer.communities)
    ? volunteer.communities
    : [];

  return {
    id: volunteer.name || '',
    name: volunteer.nickname || volunteer.display_name || volunteer.name || '',
    email_address: volunteer.email_address || '',
    gender: volunteer.gender || '--',
    gender_name: volunteer.gender_name || '--',
    municipality:
      volunteer.municipality?.municipality_display_name ||
      volunteer.municipality_display_name ||
      '--',
    age_range: volunteer.age_range || '--',
    hobbies: volunteer.hobbies || [],
    expertise_areas: volunteer.expertise_areas || [],
    skills: volunteer.skills || [],
    type: volunteer.doctype?.toLowerCase() || 'volunteer',
    image_url: volunteer.image_url || null,
    frappe_user: volunteer.frappe_user || null,
    communities: communities,
  };
};

export const parseActivityData = (data) => {
  if (!Array.isArray(data?.message)) {
    console.warn('Expected array of activities, received:', typeof data);
    return [];
  }

  return data.message.map((activity) => parseSingleActivityData(activity));
};

export const parseSingleActivityData = (activity) => {
  if (!activity) return null;

  const hobbies = Array.isArray(activity.hobbies) ? activity.hobbies : [];

  return {
    id: activity.name || '',
    title: activity.activity_title || '',
    municipality:
      activity.municipality?.municipi_nom ||
      activity.municipality?.municipality_display_name ||
      activity.municipality ||
      '',
    telegram_invite_url: activity.telegram_invite_url || null,
    startDate: activity.activity_start || null,
    endDate: activity.activity_end || null,
    activity_description: activity.activity_description || '',
    type: activity.activity_type || '--',
    capacity: activity.capacity || 0,
    limitedPlaces: activity.limited_places || false,
    participants: activity.qty_accepted_participants || 0,
    is_owner: activity.is_owner || false,
    is_organizer: activity.is_organizer || false,
    communityAgent:
      activity.community_agent?.community_agent_display_name ||
      activity.community_agent_display_name ||
      '',
    volunteer: activity.volunteer || null,
    hobbies: hobbies,
    address: activity.address || '',
    zipCode: activity.zip_code || '',
    contactPhone: activity.contact_phone || '',
    contactEmail: activity.contact_email || '',
    activityUrl: activity.activity_url || '',
    activityNotes: activity.activity_notes || '',
    image_url: activity.image_url || null,
    target_audience: activity.target_audience || null,
    movie_or_play: activity.movie_or_play || null,
    starting_point: activity.starting_point || null,
    destination_point: activity.destination_point || null,
    cost: activity.cost || null,
    raven_channel: activity.raven_channel || null,
  };
};

export const parseHobbyData = (data) => {
  if (!Array.isArray(data?.message)) {
    console.warn('Expected array of hobbies, received:', typeof data);
    return [];
  }

  return data.message.map((hobby) => ({
    name: hobby.name || '',
    item: hobby.hobby_display_name || hobby.name || '',
  }));
};

export const parseParticipantsData = (data) => {
  if (!Array.isArray(data)) {
    console.warn('Expected array of participants, received:', typeof data);
    return [];
  }

  return data.map((participant) => ({
    name: participant.beneficiary || '',
    status: participant.status || 'Pending',
  }));
};