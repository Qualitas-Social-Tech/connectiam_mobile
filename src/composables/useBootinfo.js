import { ref, onMounted } from 'vue';
import { authService } from '../services/authService';

export function useBootinfo() {
  const bootinfo = ref(null);
  const loading = ref(false);
  const error = ref(null);

  // Load bootinfo data
  const loadBootinfo = async (forceRefresh = false) => {
    loading.value = true;
    error.value = null;
    
    try {
      const data = await authService.getBootinfo(forceRefresh);
      bootinfo.value = data;
      return data;
    } catch (err) {
      console.error('Error loading bootinfo:', err);
      error.value = 'Failed to load bootinfo data';
      return null;
    } finally {
      loading.value = false;
    }
  };

  // Load bootinfo on component mount
  onMounted(async () => {
    await loadBootinfo();
  });

  return {
    bootinfo,
    loading,
    error,
    loadBootinfo
  };
} 