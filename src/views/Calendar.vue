<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/vue/24/outline';
import {
  format,
  parse,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addWeeks,
  subWeeks,
  isWithinInterval,
  isSameDay,
  parseISO,
} from 'date-fns';
import axiosInstance from '../services/api/axiosInstance';
import { API_ENDPOINTS } from '../services/api/endpoints';
import { getStatusColor, formatEventTime } from '../utils/calendarUtils';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const props = defineProps({
  id: {
    type: String,
    required: false,
  },
});

const router = useRouter();
const currentWeek = ref(new Date());
const calendarEvents = ref([]);
const lastViewedWeek = ref(new Date());
const loading = ref(true);
const error = ref(null);

const weekDays = computed(() => {
  const start = startOfWeek(currentWeek.value, { weekStartsOn: 1 }); // Start week on Monday
  const end = endOfWeek(currentWeek.value, { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end }).map((day) => ({
    date: day,
    name: t(`calendar.days.${format(day, 'EEEE').toLowerCase()}`),
    dayOfMonth: format(day, 'd'),
  }));
});

const eventsByDay = computed(() => {
  const activityMap = new Map();

  weekDays.value.forEach((day) => {
    const dayEvents = calendarEvents.value.filter((event) => {
      const startDate = parseISO(event.start);
      const endDate = event.end ? parseISO(event.end) : startDate;
      const dayStart = new Date(day.date);
      const dayEnd = new Date(day.date);
      dayStart.setHours(0, 0, 0, 0);
      dayEnd.setHours(23, 59, 59, 999);
      // Check if event overlaps with this day
      return (
        (startDate <= dayEnd && endDate >= dayStart) ||
        isSameDay(startDate, day.date) ||
        isSameDay(endDate, day.date)
      );
    });

    activityMap.set(format(day.date, 'yyyy-MM-dd'), dayEvents);
  });

  return activityMap;
});

const isFirstDayOfEvent = (event, currentDate) => {
  const eventStart = parseISO(event.start);
  return isSameDay(eventStart, currentDate);
};

const isLastDayOfEvent = (event, currentDate) => {
  const eventEnd = event.end ? parseISO(event.end) : parseISO(event.start);
  return isSameDay(eventEnd, currentDate);
};

const getEventStyle = (event, currentDate) => {
  const isFirst = isFirstDayOfEvent(event, currentDate);
  const isLast = isLastDayOfEvent(event, currentDate);
  const baseColor = event.backgroundColor || '#4f46e5';
  const opacity = isFirst ? 1 : 0.5;

  // Convert hex to rgba for middle days
  const backgroundColor = baseColor.startsWith('#')
    ? `rgba(${parseInt(baseColor.slice(1, 3), 16)}, ${parseInt(
        baseColor.slice(3, 5),
        16
      )}, ${parseInt(baseColor.slice(5, 7), 16)}, ${opacity})`
    : baseColor.replace(')', `, ${opacity})`).replace('rgb', 'rgba');

  return {
    backgroundColor,
    color: '#ffffff',
  };
};

const onEventClick = (event) => {
  // Store a copy of the current week before navigating
  lastViewedWeek.value = new Date(currentWeek.value);
  if (event && event.activity_id) {
    router.push(`/activities/${event.activity_id}`);
  }
};

const goBack = () => {
  // Restore a copy of the last viewed week when returning
  currentWeek.value = new Date(lastViewedWeek.value);
  router.back();
};

const previousWeek = () => {
  currentWeek.value = subWeeks(currentWeek.value, 1);
};

const nextWeek = () => {
  currentWeek.value = addWeeks(currentWeek.value, 1);
};

const fetchCalendarEvents = async () => {
  try {
    loading.value = true;
    error.value = null;

    // Determine current week's date range (Monday to Sunday)
    const weekStart = startOfWeek(currentWeek.value, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(currentWeek.value, { weekStartsOn: 1 });
    const fromDate = format(weekStart, 'yyyy-MM-dd');
    const toDate = format(weekEnd, 'yyyy-MM-dd');

    let url;
    if (props.id) {
      url = `${API_ENDPOINTS.CALENDAR_EVENTS}?beneficiary_id=${props.id}&startdate=${fromDate}&enddate=${toDate}`;
    } else {
      url = `${API_ENDPOINTS.CURRENT_USER_CALENDAR_EVENTS}?startdate=${fromDate}&enddate=${toDate}`;
    }
    
    const response = await axiosInstance.get(url);
    
    if (response.data?.message) {
      calendarEvents.value = response.data.message;
    } else {
      calendarEvents.value = [];
    }
  } catch (err) {
    error.value = 'Failed to load activities';
    console.error('[Calendar] Error fetching activities:', err?.message, err?.response?.status, err?.response?.data);
  } finally {
    loading.value = false;
  }
};

onMounted(fetchCalendarEvents);

// Refetch events whenever the visible week changes
watch(currentWeek, () => {
  fetchCalendarEvents();
});
</script>

<template>
  <div class="min-h-screen">
    <header
      class="bg-card-background px-4 py-3 flex items-center justify-between sticky top-0 z-10 mb-4"
    >
      <button @click="goBack" class="flex items-center text-secondary">
        <ArrowLeftIcon class="w-5 h-5" />
      </button>
      <h1 class="text-xl font-bold text-primary">
        {{ t('screens.calendar') }}
      </h1>
      <div class="w-5"></div>
    </header>

    <main class="pb-32">
      <!-- Week Navigation - Now with proper background and border -->
      <div class="bg-card-background rounded-lg mx-4 mb-4">
        <div class="flex items-center justify-between p-4 text-primary">
          <button
            @click="previousWeek"
            class="p-2 text-secondary hover:text-primary transition-colors"
          >
            <ChevronLeftIcon class="w-5 h-5" />
          </button>
          <span class="text-primary font-medium">
            {{
              t(
                `calendar.months.${format(
                  weekDays[0].date,
                  'MMMM'
                ).toLowerCase()}`
              ).substring(0, 3)
            }}
            {{ format(weekDays[0].date, 'd') }} -
            {{
              t(
                `calendar.months.${format(
                  weekDays[6].date,
                  'MMMM'
                ).toLowerCase()}`
              ).substring(0, 3)
            }}
            {{ format(weekDays[6].date, 'd, yyyy') }}
          </span>
          <button
            @click="nextWeek"
            class="p-2 text-secondary hover:text-primary transition-colors"
          >
            <ChevronRightIcon class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- Calendar Content -->
      <div class="mx-4">
        <div v-if="loading" class="p-4 text-center text-secondary">
          <div class="spinner"></div>
          <p>{{ t('info.loadingCalendar') }}</p>
        </div>

        <div v-else-if="error" class="p-4 text-center text-red-500">
          {{ error }}
        </div>

        <div v-else class="space-y-4">
          <div
            v-for="day in weekDays"
            :key="format(day.date, 'yyyy-MM-dd')"
            :class="[
              'bg-card-background rounded-lg overflow-hidden',
              format(day.date, 'yyyy-MM-dd') ===
              format(new Date(), 'yyyy-MM-dd')
                ? 'border-2 border-accent'
                : '',
            ]"
          >
            <!-- Day Header -->
            <div class="px-4 py-2 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-primary font-medium">{{ day.name }}</span>
                <span class="text-secondary text-sm">
                  {{ day.dayOfMonth }}
                </span>
              </div>
            </div>

            <!-- Day Events -->
            <div class="p-2 space-y-2">
              <div
                v-for="event in eventsByDay.get(format(day.date, 'yyyy-MM-dd'))"
                :key="event.id"
                class="p-3 bg-app-background rounded-lg cursor-pointer hover:bg-card-background transition-colors"
                @click="onEventClick(event)"
                :style="getEventStyle(event, day.date)"
              >
                <div class="flex items-center justify-between mb-1">
                  <div class="flex items-center gap-1">
                    <span
                      v-if="isFirstDayOfEvent(event, day.date)"
                      class="text-xs text-white"
                    >
                      <span class="opacity-75 mr-1">{{
                        t('fields.timeStart')
                      }}</span>
                      {{ formatEventTime(event.start) }}
                    </span>
                    <span
                      v-else-if="isLastDayOfEvent(event, day.date)"
                      class="text-xs text-white"
                    >
                      <span class="text-red-500 mr-1">{{
                        t('fields.timeEnd')
                      }}</span>
                      {{ formatEventTime(event.end || event.start) }}
                    </span>
                    <span v-else class="text-xs opacity-0">00:00</span>
                  </div>
                  <span
                    :class="[
                      getStatusColor(event.status?.name || 'Unregistered'),
                      'px-2 py-0.5 rounded-full text-xs text-white',
                    ]"
                  >
                    {{ event.status?.display_name || t('status.unregistered') }}
                  </span>
                </div>
                <p class="text-sm text-white">{{ event.title }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid var(--divider-color);
  border-top: 3px solid var(--accent-color);
  border-radius: 50%;
  margin: 20px auto;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
</style>
