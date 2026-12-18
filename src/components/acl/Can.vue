<script setup>
import { useUIPolicy } from '../../composables/useUIPolicy';
const props = defineProps({ keyName: { type: String, required: true } });
const { can } = useUIPolicy();
</script>

<template>
  <slot v-if="can(props.keyName)" />
</template>



