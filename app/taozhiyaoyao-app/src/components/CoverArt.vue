<template>
  <div class="cover">
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <!-- 线路套餐：山脊 -->
      <g v-if="art === 'peak'">
        <path d="M14 162 L98 62 L144 118 L188 48 L306 162" />
        <path class="soft" d="M188 48 L216 84 M170 70 L206 70" />
        <circle class="soft" cx="256" cy="44" r="15" />
      </g>

      <!-- 住宿：帐篷 -->
      <g v-else-if="art === 'tent'">
        <path d="M160 48 L252 162 H68 Z" />
        <path d="M160 48 V162" />
        <path class="soft" d="M160 82 L120 162 M160 82 L200 162" />
        <path class="soft" d="M20 162 H300" />
      </g>

      <!-- 交通：越野车 -->
      <g v-else-if="art === 'van'">
        <path d="M44 130 V96 q0-11 11-11 h108 l32 27 h56 q11 0 11 11 v7" />
        <circle cx="96" cy="140" r="17" />
        <circle cx="228" cy="140" r="17" />
        <path class="soft" d="M172 85 V123" />
        <path class="soft" d="M18 174 Q80 164 160 174 T302 174" />
      </g>

      <!-- 餐饮：碗与热气 -->
      <g v-else-if="art === 'bowl'">
        <path d="M70 106 H250" />
        <path d="M84 106 A86 86 0 0 0 236 106" />
        <path class="soft" d="M124 76 q11-15 0-30 M160 76 q11-15 0-30 M196 76 q11-15 0-30" />
        <path class="soft" d="M30 140 H290" />
      </g>

      <!-- 门票：票券 -->
      <g v-else-if="art === 'ticket'">
        <rect x="48" y="60" width="224" height="80" rx="12" />
        <path class="soft" d="M176 60 V140" stroke-dasharray="7 7" />
        <path class="soft" d="M196 84 h52 M196 102 h36 M196 120 h46" />
      </g>

      <!-- 技巧：绳结。
           按绳结图解（knot diagram）的惯例画：一根绳从左上进入、穿过绳圈、从右下出去。
           关键在于「压线」要一上一下 ——
             · 绳在左端断开一小段（约 12px）→ 读作绳从绳圈下面穿过；
             · 绳圈在右下断开一小段（圆心角 52°~68°）→ 读作绳压在绳圈上面。
           两处缺口是按「绳的贝塞尔曲线到圆心距离 = r」数值解出交点后切的，正好落在交点上。
           少了任何一处，就只剩「圆环被一条线划掉」，看不出结。
           圆心 (150,100) r=46；绳与圈的第二个交点实测在 60.1°。
           不要在图里再加一条内缩的同心弧当「绳的粗细」—— 实测那条弧在 168px 高度下
           只会被看成一道污渍，已经试过并去掉了。 -->
      <g v-else-if="art === 'knot'">
        <!-- 绳圈：右下留缺口 -->
        <path d="M167.2 142.7 A 46 46 0 1 1 178.3 136.3" />
        <!-- 绳：进入段，停在绳圈边界之前 -->
        <path d="M22 62 C 58 62 86 75 101 82" />
        <!-- 绳：穿出段，跨过绳圈缺口后向右甩出 -->
        <path d="M112 87 C 134 97 152 126 176 142 C 202 155 250 152 296 136" />
        <path class="soft" d="M24 188 H 296" />
      </g>

      <!-- 公益与成长：叶。
           背景留一道山脊线（走出来的那条线），前面画一片叶子（减碳与助农长出来的东西）。
           叶脉画三笔就够 —— 再多在这个尺寸下会糊成一片。 -->
      <g v-else-if="art === 'leaf'">
        <path class="soft" d="M18 174 L92 118 L146 152 L212 100 L302 174" />
        <path d="M96 150 C 96 92 140 44 214 38 C 220 112 178 156 96 150 Z" />
        <path class="soft" d="M104 146 C 132 124 168 88 208 46" />
        <path class="soft" d="M126 134 C 136 116 142 98 144 78 M158 116 C 170 98 178 82 184 66" />
      </g>

      <!-- 安全：盾。
           这一屏讲的是「万一出事，位置不用你说」，所以盾里放的不是对勾而是定位针 ——
           救援锁定要交接的第一项就是坐标，画对勾只说「安全」，说不出「定位」。 -->
      <g v-else>
        <!-- 盾形外轮廓 + 内轮廓（双层描边，徽章感） -->
        <path d="M160 34 L244 66 v50 q0 42 -84 60 q-84 -18 -84 -60 V66 Z" />
        <path class="soft" d="M160 48 L232 76 v40 q0 34 -72 50 q-72 -16 -72 -50 V76 Z" />
        <!-- 盾内定位针 -->
        <path d="M160 76 c -14 0 -25 11 -25 25 c 0 17 25 40 25 40 c 0 0 25 -23 25 -40 c 0 -14 -11 -25 -25 -25 Z" />
        <circle class="soft" cx="160" cy="101" r="9" />
      </g>
    </svg>
  </div>
</template>

<script setup>
defineProps({ art: { type: String, default: 'peak' } })
</script>

<style scoped>
.cover {
  width: 100%;
  height: 100%;
  background: var(--bg-2);
  background-image: radial-gradient(var(--line) 1px, transparent 1px);
  background-size: 16px 16px;
}
svg {
  width: 100%;
  height: 100%;
  display: block;
  fill: none;
  stroke: var(--accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.9;
}
svg .soft {
  opacity: 0.38;
  stroke-width: 2.4;
}
</style>
