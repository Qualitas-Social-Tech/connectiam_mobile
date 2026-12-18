<script setup>
import { useUIPolicy } from '../composables/useUIPolicy';

const { can } = useUIPolicy();
defineProps({
  beneficiary: {
    type: Object,
    required: true,
    validator: (value) => {
      return ['id', 'name', 'fullName', 'email', 'phone'].every(key => key in value);
    }
  }
});
</script>

<template>
  <div class="beneficiary-card">
    <h3>{{ beneficiary.name }}</h3>
    <div class="details">
      <p v-if="beneficiary.fullName">
        <strong>Full Name:</strong> {{ beneficiary.fullName }}
      </p>
      <p v-if="beneficiary.email">
        <strong>Email:</strong> {{ beneficiary.email }}
      </p>
      <p v-if="beneficiary.phone">
        <strong>Phone:</strong> {{ beneficiary.phone }}
      </p>
    </div>
    <div v-if="can('action.viewBeneficiaryCommunities') && beneficiary.communities && beneficiary.communities.length" class="communities">
      <div class="badges">
        <span
          v-for="community in beneficiary.communities"
          :key="community"
          class="badge"
        >
          {{ community }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.beneficiary-card {
  background: #ffffff;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.beneficiary-card h3 {
  margin: 0 0 15px 0;
  color: #2c3e50;
}

.details {
  font-size: 0.9em;
}

.details p {
  margin: 8px 0;
}

strong {
  color: #486581;
}

.communities {
  margin-top: 12px;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 500;
  background: rgba(59, 130, 246, 0.1);
  color: #2563eb;
  border: 1px solid rgba(59, 130, 246, 0.2);
}
</style>