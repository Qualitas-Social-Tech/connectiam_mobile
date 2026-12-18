<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { Capacitor } from '@capacitor/core';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  anchorRight: { type: Boolean, default: true }
});

const emit = defineEmits(['update:modelValue', 'select']);

const { t } = useI18n();

const searchQuery = ref('');
const panelRef = ref(null);

const STORAGE_KEY = 'recentEmojis_v1';
const MAX_RECENT = 24;

const allEmojis = [
  // Smileys & emotion
  '😀','😁','😂','🤣','😊','🙂','🙃','😉','😍','😘','😜','🤗','🤔','🤨','🙄','😏','😴','😢','😭','😤','😡','🤯','🤩','😬','😇',
  // Gestures & people
  '👍','👎','👋','🙌','🙏','💪','👏','🤝','👌','✌️','🤞','🤘','👀','🫶','🫰',
  // Hearts & celebration
  '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💖','💔','🔥','✨','🎉','🎊','⭐','🌟','💯',
  // Objects & misc
  '📌','📎','📷','🖼️','📁','📄','⏰','📅','📍','🚀','🧠','💡','✅','❌','❗','❓','⚠️'
];

const recent = ref([]);

const loadRecent = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    recent.value = raw ? JSON.parse(raw) : [];
  } catch {
    recent.value = [];
  }
};

const saveRecent = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent.value));
  } catch {}
};

onMounted(loadRecent);

const filteredEmojis = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return allEmojis;
  // crude filter: match by unicode name is not trivial; match by colon aliases not available
  // Allow searching hearts, star, fire by common ascii words
  const aliasMap = {
    heart: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💖','💔'],
    star: ['⭐','🌟'],
    fire: ['🔥'],
    party: ['🎉','🎊'],
    ok: ['👌','✅'],
    check: ['✅'],
    idea: ['💡'],
    rocket: ['🚀'],
    clap: ['👏'],
    pray: ['🙏'],
    smile: ['😀','😁','😊','🙂','😉','😍','😘','😜','🤩','😇'],
    laugh: ['😂','🤣'],
    cry: ['😢','😭'],
    angry: ['😡','😤']
  };
  const aliasMatches = Object.entries(aliasMap)
    .filter(([k]) => k.includes(q))
    .flatMap(([, list]) => list);
  // if an alias matches, show that subset plus any direct contains of the literal char (rare)
  const set = new Set(aliasMatches);
  for (const e of allEmojis) {
    if (e.includes(q)) set.add(e);
  }
  return Array.from(set);
});

const showRecent = computed(() => !searchQuery.value.trim() && recent.value.length > 0);

const handleSelect = (emoji) => {
  // Update recent list (move to front)
  const list = recent.value.filter(e => e !== emoji);
  list.unshift(emoji);
  recent.value = list.slice(0, MAX_RECENT);
  saveRecent();
  emit('select', emoji);
  emit('update:modelValue', false);
};

const close = () => emit('update:modelValue', false);

const onKeydown = (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    close();
  }
};

watch(() => props.modelValue, (open) => {
  if (open) {
    const isNative = typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform();
    const platform = isNative ? Capacitor.getPlatform() : '';
    const isMobile = isNative && (platform === 'android' || platform === 'ios');
    if (!isMobile) {
      setTimeout(() => {
        try { panelRef.value?.querySelector('input')?.focus?.(); } catch {}
      }, 0);
    }
    document.addEventListener('keydown', onKeydown);
  } else {
    document.removeEventListener('keydown', onKeydown);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div 
    v-if="modelValue" 
    ref="panelRef"
    class="emoji-picker absolute bottom-12 z-20 w-72 max-h-80 rounded-lg border border-divider bg-[var(--card-background)] shadow-lg p-2"
    :class="{ 'right-2': anchorRight, 'left-2': !anchorRight }"
  >
    <input
      type="text"
      v-model="searchQuery"
      class="w-full mb-2 px-2 py-1 rounded border border-divider bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
      :placeholder="t('channels.input.searchEmoji')"
      aria-label="Search emojis"
    />

    <div v-if="showRecent" class="mb-2">
      <div class="text-xs text-[var(--text-secondary)] px-1 mb-1">{{ t('channels.input.recent') }}</div>
      <div class="grid grid-cols-8 gap-1">
        <button
          v-for="e in recent"
          :key="`recent-${e}`"
          class="emoji-btn"
          @click="handleSelect(e)"
          type="button"
        >{{ e }}</button>
      </div>
    </div>

    <div v-if="filteredEmojis.length > 0" class="grid grid-cols-8 gap-1 overflow-y-auto" style="max-height: 11rem;">
      <button
        v-for="e in filteredEmojis"
        :key="e"
        class="emoji-btn"
        @click="handleSelect(e)"
        type="button"
      >{{ e }}</button>
    </div>
    <div v-else class="text-sm text-center text-[var(--text-secondary)] py-3">
      {{ t('channels.input.noEmojiResults') }}
    </div>
  </div>
  
</template>

<style scoped>
.emoji-btn {
  font-size: 20px;
  line-height: 28px;
  padding: 4px;
  border-radius: 6px;
}
.emoji-btn:hover {
  background: rgba(125,125,125,0.12);
}
</style>

