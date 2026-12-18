<script setup>
import { ref, onMounted } from 'vue';
import { beneficiaryService } from '../services/beneficiaryService';
import BeneficiaryCard from './BeneficiaryCard.vue';

const beneficiaries = ref([]);
const loading = ref(true);
const error = ref(null);

const fetchBeneficiaries = async () => {
  try {
    loading.value = true;
    error.value = null;
    
    const { error: apiError, data } = await beneficiaryService.getBeneficiaries();
    
    if (apiError) {
      error.value = apiError;
      return;
    }
    
    beneficiaries.value = data || [];
  } catch (err) {
    error.value = 'Failed to load beneficiaries. Please try again later.';
  } finally {
    loading.value = false;
  }
};

const retryFetch = () => {
  fetchBeneficiaries();
};

onMounted(fetchBeneficiaries);
</script>

<template>
  <div class="beneficiary-list">
    <div class="header">
      <h2>Beneficiaries</h2>
      <button 
        v-if="error" 
        @click="retryFetch" 
        class="retry-button"
      >
        Retry
      </button>
    </div>
    
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <p>Loading beneficiaries...</p>
    </div>
    
    <div v-else-if="error" class="error">
      <p>{{ error }}</p>
    </div>
    
    <div v-else-if="beneficiaries.length === 0" class="empty">
      <p>No beneficiaries found.</p>
    </div>
    
    <div v-else class="beneficiaries-grid">
      <BeneficiaryCard
        v-for="beneficiary in beneficiaries"
        :key="beneficiary.id"
        :beneficiary="beneficiary"
      />
    </div>
  </div>
</template>

<style scoped>
.beneficiary-list {
  padding: 20px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.retry-button {
  background-color: #4a5568;
  color: white;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.2s;
}

.retry-button:hover {
  background-color: #2d3748;
}

.beneficiaries-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
  margin-top: 20px;
}

.loading, .error, .empty {
  text-align: center;
  padding: 40px 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #f3f3f3;
  border-top: 3px solid #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.error {
  color: #dc3545;
  background-color: #fff5f5;
  border: 1px solid #fed7d7;
}

.empty {
  color: #666;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>