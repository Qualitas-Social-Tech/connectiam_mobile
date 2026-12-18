<!-- SearchableDropdown.vue -->
<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { MagnifyingGlassIcon } from '@heroicons/vue/24/outline';
import Fuse from 'fuse.js';

const props = defineProps({
  options: {
    type: Array,
    required: true
  },
  modelValue: {
    type: String,
    required: true
  },
  placeholder: {
    type: String,
    default: 'Search...'
  },
  label: {
    type: String,
    required: true
  },
  displayKey: {
    type: String,
    default: 'name'
  },
  valueKey: {
    type: String,
    default: 'name'
  }
});

const emit = defineEmits(['update:modelValue']);

const displayValue = ref('');
const showDropdown = ref(false);
const dropdownRef = ref(null);
const inputRef = ref(null);
const initialValue = ref('');

const filteredOptions = ref([]);

// Set initial display value when component mounts
onMounted(() => {
  if (props.modelValue) {
    const selectedOption = props.options.find(opt => opt[props.valueKey] === props.modelValue);
    displayValue.value = selectedOption ? selectedOption[props.displayKey] : props.modelValue;
    initialValue.value = displayValue.value;
  }
  filteredOptions.value = props.options;
});

const updateFilteredOptions = (query) => {
  if (!query.trim()) return props.options;
  
  return props.options.filter(option => 
    option[props.displayKey].toLowerCase().includes(query.toLowerCase())
  );
};

watch(() => props.modelValue, (newValue) => {
  // Find the option with matching value and set its display value
  const selectedOption = props.options.find(opt => opt[props.valueKey] === newValue);
  displayValue.value = selectedOption ? selectedOption[props.displayKey] : newValue;
  filteredOptions.value = updateFilteredOptions(displayValue.value);
}, { immediate: true });

watch(displayValue, (newQuery) => {
  filteredOptions.value = updateFilteredOptions(newQuery);
});

// Handle click outside to close dropdown
const handleClickOutside = (event) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    showDropdown.value = false;
    // If there's a selected value but no matching option, keep the display value
    if (props.modelValue && !props.options.find(opt => opt[props.valueKey] === props.modelValue)) {
      displayValue.value = props.modelValue;
    }
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  filteredOptions.value = props.options;
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});

const handleFocus = () => {
  showDropdown.value = true;
  // Show all options when focusing
  filteredOptions.value = props.options;
};

const handleInput = () => {
  // Update filtered options
  filteredOptions.value = updateFilteredOptions(displayValue.value);
  // Update model value with current input
  emit('update:modelValue', displayValue.value);
};

const selectOption = (option) => {
  displayValue.value = option[props.displayKey];
  emit('update:modelValue', option[props.valueKey]);
  showDropdown.value = false;
};
</script>

<template>
  <div class="relative" ref="dropdownRef">
    <label class="block text-sm text-primary mb-2">{{ label }}</label>
    <div class="relative">
      <MagnifyingGlassIcon 
        class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
      />
      <input
        ref="inputRef"
        v-model="displayValue"
        type="text"
        class="w-full bg-app-background text-primary rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent"
        :placeholder="placeholder"
        @focus="handleFocus"
        @click="handleFocus"
        @input="handleInput"
      />
      
      <!-- Dropdown -->
      <div
        v-if="showDropdown"
        class="absolute z-50 w-full mt-1 bg-card-background rounded-lg shadow-lg max-h-60 overflow-auto"
      >
        <div
          v-if="filteredOptions.length === 0"
          class="px-4 py-2 text-sm text-secondary text-center"
        >
          No results found
        </div>
        <button
          v-for="option in filteredOptions"
          :key="option[valueKey]"
          @click="selectOption(option)"
          class="w-full px-4 py-2 text-left text-sm hover:bg-accent/10 text-primary transition-colors cursor-pointer"
          :class="{ 'text-accent': option[valueKey] === modelValue }"
        >
          {{ option[displayKey] }}
        </button>
      </div>
    </div>
  </div>
</template>