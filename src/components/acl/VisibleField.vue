<script setup>
import { useUIPolicy } from '../../composables/useUIPolicy';
const props = defineProps({ resource: { type: String, required: true }, field: { type: String, required: true } });
const { canViewField } = useUIPolicy();
</script>

<template>
  <slot v-if="canViewField(props.resource, props.field)" />
</template>



