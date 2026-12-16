<template>
  <div class="page no-tab"><Sync mobile :local-plans="plans" /></div>
</template>
<script setup>
import Sync from "../components/Sync.vue";
import { plan, biz, call } from "../bridge.js";
const user = call(biz.currentUser, null);
const plans = user?.id
  ? call(plan.planList, [], user.id).map((p) => ({
      title: p.name,
      date: p.plannedDate,
      start: p.startTime || "08:00",
      hours: p.planHours,
      memo: [p.route, p.notes].filter(Boolean).join("\n"),
      gear: (p.customGear || [])
        .map((g) => (g.name || g.key) + " × " + (g.qty || 1))
        .join("、"),
    }))
  : [];
</script>
