// Name of the Frappe app on the backend that exposes the whitelisted API
// methods this client calls (`/api/method/<app>.api.*`). Set
// VITE_FRAPPE_APP_NAME in your .env to the app installed on your site.
export const FRAPPE_APP_NAME = import.meta.env.VITE_FRAPPE_APP_NAME || 'community_management';

// URL of a whitelisted method in the backend app's `api` package,
// e.g. apiMethod('activity_api.get_activities').
export const apiMethod = (method) => `/api/method/${FRAPPE_APP_NAME}.api.${method}`;

export const API_ENDPOINTS = {
  // User authentication endpoints 
  LOGIN: '/api/method/login',
  LOGOUT: '/api/method/logout',
  GET_USER: '/api/method/frappe.auth.get_logged_user',
  
  // Custom app endpoints - must be whitelisted in Frappe
  BENEFICIARY: apiMethod('beneficiary_api.get_beneficiaries'),
  VOLUNTEER: apiMethod('volunteer_api.get_volunteers'),
  ACTIVITY: apiMethod('activity_api.get_activities'),
  ACTIVITY_PARTICIPANTS: apiMethod('beneficiary_activity_api.get_participants'),
  CANDIDATE_ACTIVITIES: apiMethod('activity_api.get_candidate_activities_for_beneficiary'),
  CREATE_ACTIVITY: apiMethod('activity_api.create_activity'),
  DELETE_ACTIVITY: apiMethod('activity_api.delete_activity'),
  ACTIVITY_BLUEPRINTS: apiMethod('activity_blueprints.get_activity_blueprints'),
  ACTIVITY_STATUS_OPTIONS: apiMethod('activity_api.get_beneficiary_activity_status_options'),
  ATTENDANCE_STATUS_OPTIONS: apiMethod('activity_api.get_beneficiary_activity_attendance_status_options'),
  CONFIRMED_PARTICIPANTS: apiMethod('beneficiary_activity_api.get_confirmed_participants'),
  SET_ATTENDANCE_STATUS: apiMethod('beneficiary_activity_api.set_beneficiary_activity_attendance_status'),
  JOIN_ACTIVITY: apiMethod('activity_api.join_activity'),
  
  // Standard Frappe resource endpoints
  HOBBY: '/api/resource/Hobby',
  COORDINATOR: '/api/resource/Coordinator',
  BENEFICIARY_ACTIVITY: '/api/resource/Beneficiary_Activity',
  MUNICIPALITY: '/api/resource/Municipality',
  COMMUNITY_AGENT: '/api/resource/Community Agent?limit_page_length=None&fields=["name", "display_name", "municipality", "hobbies"]',
  CALENDAR_EVENTS: apiMethod('calendar_api.get_beneficiary_calendar_events'),
  CURRENT_USER_CALENDAR_EVENTS: apiMethod('calendar_api.get_current_beneficiary_calendar_events')
};

export const PERMITTED_FIELDS = {
  BENEFICIARY: [
    'name',
    'nickname',
    'dob',
    'gender',
    'marital_status',
    'municipality',
    'email',
    'phone',
    'mobile',
    'lives_alone',
    'difficulties_in_accessing_community_environments',
    'has_a_smart_device',
    'derivation',
    'level_of_education'
  ],
  VOLUNTEER: [
    'name',
    'nickname',
    'email_address',
    'gender',
    'municipality'
  ],
  ACTIVITY: [
    'name',
    'activity_title',
    'municipality',
    'activity_start',
    'activity_end',
    'activity_description',
    'activity_type',
    'capacity',
    'limited_places',
    'assigned_beneficiaries_count',
    'community_agent',
    'volunteer',
    'hobbies',
    'address_line1',
    'address_line2',
    'zip_code',
    'contact_phone',
    'contact_email',
    'activity_url',
    'activity_notes'
  ],
  MUNICIPALITY: [
    'name'
  ]
};