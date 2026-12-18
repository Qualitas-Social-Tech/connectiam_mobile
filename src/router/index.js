import { createRouter, createWebHistory } from 'vue-router';
import CommunitySection from '../views/CommunitySection.vue';
import BeneficiaryDetails from '../views/BeneficiaryDetails.vue';
import VolunteerDetails from '../views/VolunteerDetails.vue';
import Activities from '../views/Activities.vue';
import ActivityDetails from '../views/ActivityDetails.vue';
import CommunityAgentDetails from '../views/CommunityAgentDetails.vue';
import Profile from '../views/Profile.vue';
import Calendar from '../views/Calendar.vue';
import Surveys from '../views/Surveys.vue';
import Login from '../views/Login.vue';
import { authService } from '../services/authService';
import { getUserRoles } from '../utils/roleUtils';
import { buildPolicyForRoles, canByPolicy } from '../policies/uiPolicy';

const routes = [
  {
    path: '/',
    redirect: (to) => {
      // Check if user is logged in
      const session = authService.getStoredSession();
      if (session?.isLoggedIn) {
        // User is logged in, redirect all users to chat
        return '/chat';
      } else {
        // User is not logged in, redirect to phone login
        return '/phone-login';
      }
    }
  },
  {
    path: '/login',
    redirect: '/email-login',
    meta: { requiresAuth: false }
  },
  {
    path: '/email-login',
    name: 'EmailLogin',
    component: Login,
    meta: { requiresAuth: false }
  },
  {
    path: '/phone-login',
    name: 'PhoneLogin',
    component: () => import('../views/PhoneLogin.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/sms-login-loading',
    name: 'SMSLoginLoading',
    component: () => import('../views/SMSLoginLoading.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/users',
    name: 'Users',
    component: CommunitySection,
    meta: { requiresAuth: true }
  },
  {
    path: '/users/:id/beneficiary',
    name: 'BeneficiaryDetails',
    component: BeneficiaryDetails,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/users/:id/volunteer',
    name: 'VolunteerDetails',
    component: VolunteerDetails,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/users/:id',
    redirect: to => {
      // Redirect to the users list if no specific user type is provided
      return { path: '/users' };
    },
    meta: { requiresAuth: true }
  },
  {
    path: '/activities',
    name: 'Activities',
    component: Activities,
    meta: { requiresAuth: true }
  },
  {
    path: '/activities/:id',
    name: 'ActivityDetails',
    component: ActivityDetails,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/community',
    name: 'Community',
    redirect: { path: '/users', query: { tab: 'community' } },
    meta: { requiresAuth: true }
  },
  {
    path: '/community/:id',
    name: 'CommunityAgentDetails',
    component: CommunityAgentDetails,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/profile',
    name: 'Profile',
    component: Profile,
    meta: { requiresAuth: true }
  },
  {
    path: '/calendar',
    name: 'CalendarSelf',
    component: Calendar,
    props: false,
    meta: { requiresAuth: true }
  },
  {
    path: '/calendar/:id',
    name: 'Calendar',
    component: Calendar,
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/surveys',
    name: 'Surveys',
    component: Surveys,
    meta: { requiresAuth: true }
  },
  {
    path: '/surveys/details/:surveyId',
    name: 'SurveyDetails',
    component: () => import('../views/SurveyDetails.vue'),
    props: true,
    meta: { requiresAuth: true }
  },
  {
    path: '/chat',
    name: 'Chat',
    component: () => import('../views/ChatView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/:id',
    name: 'ChatDetail',
    component: () => import('../views/ChatDetailView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/search',
    name: 'ChatSearch',
    component: () => import('../views/ChatSearchView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/create-channel',
    name: 'CreateChannel',
    component: () => import('../views/CreateChannelView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/create-dm',
    name: 'CreateDirectMessage',
    component: () => import('../views/CreateDirectMessageView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/saved',
    name: 'SavedMessages',
    component: () => import('../views/SavedMessagesView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat/:id/info',
    name: 'ChannelInfo',
    component: () => import('../views/ChannelInfoView.vue'),
    meta: { requiresAuth: true }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

// Navigation guard to check authentication and section access
router.beforeEach((to, from, next) => {
  // Check if route requires authentication
  if (to.meta.requiresAuth === false) {
    // Login page or other public routes
    next();
  } else {
    // Protected routes - check if user is logged in
    const session = authService.getStoredSession();
    if (session?.isLoggedIn) {
      // Evaluate section access
      const roles = session?.bootinfo?.roles || getUserRoles();
      const policy = buildPolicyForRoles(roles || []);
      const path = to.path;

      // Restrict volunteer details for roles without volunteer tab access
      if (to.name === 'VolunteerDetails' && !canByPolicy(policy, 'action.viewVolunteerTab')) {
        return next('/users');
      }

      // Special case: Beneficiary calendar view by ID
      // Allow users who can view beneficiary activities (e.g., Volunteers) or beneficiaries with calendar section access
      if (path.startsWith('/calendar/')) {
        if (canByPolicy(policy, 'action.viewBeneficiaryActivitiesTab') || canByPolicy(policy, 'section.calendar')) {
          return next();
        }
      }
      // Map paths to section keys
      let sectionKey = 'section.chat';
      if (path.startsWith('/users') || path.startsWith('/community')) sectionKey = 'section.community';
      else if (path.startsWith('/activities')) sectionKey = 'section.activities';
      else if (path.startsWith('/surveys')) sectionKey = 'section.surveys';
      else if (path.startsWith('/calendar')) sectionKey = 'section.calendar';
      else if (path.startsWith('/profile')) sectionKey = 'section.profile';
      else if (path.startsWith('/chat')) sectionKey = 'section.chat';
      if (canByPolicy(policy, sectionKey)) {
        next();
      } else {
        // Redirect to first allowed section
        if (policy.sections.chat) return next('/chat');
        if (policy.sections.profile) return next('/profile');
        if (policy.sections.activities) return next('/activities');
        if (policy.sections.calendar) return next('/calendar');
        if (policy.sections.community) return next('/users');
        if (policy.sections.surveys) return next('/surveys');
        next('/chat');
      }
    } else {
      // Redirect to login if not authenticated
      next('/phone-login');
    }
  }
});

// Add navigation guard to track channel visits when leaving chat pages
router.afterEach((to, from) => {
  // Check if we're navigating away from a chat detail view
  if (from.path.startsWith('/chat/') && from.params.id && !to.path.startsWith('/chat/')) {
    // Track the visit for the channel we're leaving
    const channelId = from.params.id;
    
    // Use the centralized mark as read utility
    import('../utils/markAsRead.js').then(({ markChannelAsRead }) => {
      markChannelAsRead(channelId, 'router-guard');
    });
  }
});

export default router;