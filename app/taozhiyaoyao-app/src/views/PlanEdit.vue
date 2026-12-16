<template>
  <div class="page no-tab pedit">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 退出</div>
      <div class="pgt">{{ editingId ? '编辑行程' : '新建行程' }}</div>
    </div>

    <!-- ============ 步骤指示器 ============ -->
    <div class="steps">
      <template v-for="(t, i) in stepTitles" :key="t">
        <div class="step-dot" :class="{ on: step >= i + 1, cur: step === i + 1 }">
          <span v-if="step > i + 1">✓</span><span v-else>{{ i + 1 }}</span>
        </div>
        <span class="step-name" :class="{ cur: step === i + 1 }">{{ t }}</span>
        <div v-if="i < 3" class="step-line" :class="{ on: step > i + 1 }"></div>
      </template>
    </div>

    <!-- ============ Step1 基础信息 ============ -->
    <template v-if="step === 1">
      <div class="card">
        <div class="form-label">行程名称 <span class="req">*</span></div>
        <input class="input" maxlength="30" v-model="draft.name" placeholder="如：四姑娘山二峰" />

        <div class="form-label">活动类型</div>
        <select class="picker-box" v-model="draft.activityType">
          <option v-for="a in actOpts" :key="a.key" :value="a.key">{{ a.name }}</option>
        </select>
        <div v-if="!isQuant" class="small">该类型不接入行程量化，按等级评定难度</div>

        <div class="form-label">路线 / 目的地 <span class="req">*</span></div>
        <input class="input" maxlength="60" v-model="draft.route" placeholder="如：四姑娘山镇 - 二峰大本营 - 顶峰" />

        <div class="form-label">计划出发时间</div>
        <div class="row">
          <input class="input flex-1" type="date" v-model="draft.plannedDate" />
          <input class="input" style="width: 118px" type="time" v-model="draft.startTime" />
        </div>

        <template v-if="!isQuant">
          <div class="form-label">难度等级</div>
          <select class="picker-box" v-model="draft.difficultyKey">
            <option v-for="d in diffOpts" :key="d.key" :value="d.key">{{ d.name }} {{ d.en }}</option>
          </select>

          <template v-for="df in detailFields" :key="df.key">
            <div class="form-label">{{ df.label }}</div>
            <select class="picker-box" :value="df.keys[df.index]" @change="setDetail(df.key, $event)">
              <option v-for="(n, i) in df.names" :key="df.keys[i]" :value="df.keys[i]">{{ n }}</option>
            </select>
            <div v-if="df.hint" class="small">{{ df.hint }}</div>
          </template>
        </template>

        <div class="form-label">备注</div>
        <textarea class="textarea" maxlength="200" v-model="draft.notes" placeholder="路线要点、注意事项、紧急联系人等"></textarea>
      </div>

      <!-- ===== 路线轨迹：GPX 导入（仅本机解析，不上传）===== -->
      <div class="sect"><span class="st"><TIcon name="map" /> 路线轨迹</span><span class="sa">导入 GPX · 自动计算里程与爬升下降</span></div>
      <div class="card">
        <template v-if="draft.gpx.pointCount > 0">
          <div class="gpx-row">
            <div class="gpx-file"><TIcon name="folder" /> {{ draft.gpx.fileName }}</div>
            <span class="gpx-x" @click="clearGpx">移除</span>
          </div>
          <div class="gpx-stat">
            <span>{{ draft.gpx.pointCount }} 点</span>
            <span>{{ gpxTotalKm }} km</span>
            <span>↑ {{ draft.gpx.ascentM }} m</span>
            <span>↓ {{ draft.gpx.descentM }} m</span>
          </div>
          <div v-if="draft.gpx.hasEle" class="gpx-stat">
            <span>最低 {{ draft.gpx.minEleM }} m</span>
            <span>最高 {{ draft.gpx.maxEleM }} m</span>
          </div>
          <div v-else class="gpx-warn"><TIcon name="alert" /> 该 GPX 不含海拔数据，仅自动计算里程；爬升 / 下降请手动填写</div>

          <div class="gpx-mode" :class="{ on: gpxLocked }">
            {{ gpxLocked ? '● 已由 GPX 自动计算里程与爬升' : '○ 手动填写模式' }}
          </div>

          <div class="row" style="margin-top: 12px">
            <div v-if="gpxLocked" class="btn flex-1" @click="unlockGpx">改用手动填写</div>
            <div v-else class="btn flex-1" @click="relockGpx">恢复自动计算</div>
            <div class="btn flex-1" @click="recalcFromGpx">按轨迹重算</div>
          </div>

          <!-- 立体轨迹图：导入后立刻看到路线走向（斜投影幕帘，本地渲染） -->
          <div v-if="gpxTrack" class="gpx-3d">
            <Track3DCanvas :points="gpxTrack.points" :theme="t3dTheme" :height="150" />
            <div class="g3-axis">
              <span class="g3-ax">0 km</span>
              <span class="g3-ax">{{ gpxTrack.minEle }} ~ {{ gpxTrack.maxEle }} m</span>
              <span class="g3-ax">{{ gpxTrack.axisKm }} km</span>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="btn btn-primary btn-block" @click="onImportGpxFile"><TIcon name="folder" /> 选择 .gpx 文件</div>
          <div class="btn btn-block" style="margin-top: 10px" @click="openPaste"><TIcon name="doc" /> 粘贴 GPX 文本</div>
          <div class="small" style="margin-top: 10px">
            在本地解析，不上传。导入后自动计算总里程、累计爬升 / 下降与最高海拔，并直接写入下方分段与评级，不需要手动填写爬升。建议用含 &lt;ele&gt; 海拔数据的轨迹文件。
          </div>
        </template>
      </div>

      <!-- ===== 路线环境：天气 + 海拔，影响实时计算 ===== -->
      <div class="sect"><span class="st"><TIcon name="cloud-sun" /> 路线环境</span><span class="sa">影响实时能耗、出汗率、心肺建议</span></div>
      <div class="card">
        <div class="row">
          <div class="col flex-1">
            <span class="mini-label">气温 ℃</span>
            <input class="input" inputmode="decimal" :value="draft.env.tempC" @input="setEnvNum('tempC', $event)" placeholder="20" />
          </div>
          <div class="col flex-1">
            <span class="mini-label">湿度 %</span>
            <input class="input" inputmode="numeric" :value="draft.env.humidity" @input="setEnvNum('humidity', $event)" placeholder="55" />
          </div>
        </div>
        <div class="row" style="margin-top: 12px">
          <div class="col flex-1">
            <span class="mini-label">风速 km/h</span>
            <input class="input" inputmode="decimal" :value="draft.env.windKph" @input="setEnvNum('windKph', $event)" placeholder="10" />
          </div>
          <div class="col flex-1">
            <span class="mini-label">降水 mm</span>
            <input class="input" inputmode="decimal" :value="draft.env.precipMm" @input="setEnvNum('precipMm', $event)" placeholder="0" />
          </div>
        </div>
        <div class="row" style="margin-top: 12px">
          <div class="col flex-1">
            <span class="mini-label">营地/最高海拔 m</span>
            <input class="input" inputmode="numeric" :value="draft.env.altitudeM" @input="setEnvNum('altitudeM', $event)" placeholder="0" />
          </div>
          <div class="col flex-1">
            <span class="mini-label">天气</span>
            <select class="picker-box" :value="draft.env.forecast" @change="setForecast($event)">
              <option v-for="(n, i) in envForecastNames" :key="n" :value="envForecastKeys[i]">{{ n }}</option>
            </select>
          </div>
        </div>
        <div class="contact-row">
          <span>雷暴预警（避免暴露地形与山脊）</span>
          <input class="sw" type="checkbox" :checked="draft.env.thunderstorm" @change="draft.env.thunderstorm = $event.target.checked" />
        </div>
      </div>
    </template>

    <!-- ============ Step2 行程量化（自动专业评级） ============ -->
    <template v-if="step === 2">
      <div class="card">
        <div class="hero-grid">
          <div class="hcell">
            <span class="hnum">{{ calc ? calc.distance : 0 }}</span><span class="hunit">km</span>
            <span class="hlabel">总里程</span>
          </div>
          <div class="hcell">
            <span class="hnum">{{ calc ? calc.ascent : 0 }}</span><span class="hunit">m</span>
            <span class="hlabel">累计爬升</span>
          </div>
          <div class="hcell">
            <span class="hnum">{{ calc ? calc.days : 1 }}</span><span class="hunit">天</span>
            <span class="hlabel">行程天数</span>
          </div>
          <div class="hcell">
            <span class="hnum">{{ calc ? calc.planH : 0 }}</span><span class="hunit">h</span>
            <span class="hlabel">含休息</span>
          </div>
        </div>

        <template v-if="calc">
          <div class="diff-line">
            <span class="diff-en" :style="{ color: calc.diffColor }">{{ calc.diffEn }} {{ calc.diffName }}</span>
            <span class="diff-score">{{ calc.diffScore }} 分（强度 {{ calc.diffI }} + 技术 {{ calc.diffT }} + 风险 {{ calc.diffR }}）</span>
          </div>
          <div class="diff-note"><TIcon name="sparkle" /> 系统按奈史密斯分段模型与 I/T/R 三维评分自动评级，改动分段即时重算</div>
          <div v-if="calc.modifier !== 1" class="small">队伍修正系数 ×{{ calc.modifier }}（重装/高海拔/冬季叠乘）</div>
        </template>
        <div v-else class="small">该活动类型不接入行程量化，按 Step1 选择的难度等级评定。</div>
      </div>

      <div class="sect"><span class="st">行程分段</span><span class="sa">改动即时重算评级</span></div>
      <div v-for="(sg, idx) in segs" :key="sg.id" class="card seg-card">
        <div class="row" style="justify-content: space-between">
          <input class="input flex-1" placeholder="分段名称" v-model="draft.segments[idx].name" />
          <div class="del" @click="delSeg(idx)">✕</div>
        </div>
        <div class="row" style="margin-top: 12px">
          <input class="input flex-1" placeholder="起点" v-model="draft.segments[idx].start" />
          <input class="input flex-1" placeholder="终点" v-model="draft.segments[idx].end" />
        </div>

        <!-- 里程 / 爬升 / 下降：GPX 锁定态下为自动计算只读值 -->
        <template v-if="gpxLocked">
          <div class="row" style="margin-top: 12px">
            <div class="col flex-1">
              <span class="mini-label">里程 km</span>
              <div class="readout">{{ sg.distance }}</div>
            </div>
            <div class="col flex-1">
              <span class="mini-label">爬升 m</span>
              <div class="readout">↑ {{ sg.ascent }}</div>
            </div>
            <div class="col flex-1">
              <span class="mini-label">下降 m</span>
              <div class="readout">↓ {{ sg.descent }}</div>
            </div>
          </div>
          <div class="lock-hint"><TIcon name="map" /> 由 GPX 轨迹自动计算，不可手动填写</div>
        </template>
        <div v-else class="row" style="margin-top: 12px">
          <div class="col flex-1">
            <span class="mini-label">里程 km</span>
            <input class="input" inputmode="decimal" :value="sg.distance" @input="setSegNum(idx, 'distance', $event)" />
          </div>
          <div class="col flex-1">
            <span class="mini-label">爬升 m</span>
            <input class="input" inputmode="decimal" :value="sg.ascent" @input="setSegNum(idx, 'ascent', $event)" />
          </div>
          <div class="col flex-1">
            <span class="mini-label">下降 m</span>
            <input class="input" inputmode="decimal" :value="sg.descent" @input="setSegNum(idx, 'descent', $event)" />
          </div>
        </div>

        <div class="row" style="margin-top: 12px; justify-content: space-between">
          <select class="picker-box" style="max-width: 190px" :value="draft.segments[idx].terrain" @change="setSegTerrain(idx, $event)">
            <option v-for="t in terrainOpts" :key="t.key" :value="t.key">路况：{{ t.name }}</option>
          </select>
          <div class="row">
            <input class="sw" type="checkbox" :checked="!!draft.segments[idx].water" @change="draft.segments[idx].water = $event.target.checked" />
            <span class="small">补水</span>
            <input class="sw" type="checkbox" :checked="!!draft.segments[idx].retreat" @change="draft.segments[idx].retreat = $event.target.checked" />
            <span class="small">下撤</span>
          </div>
        </div>
      </div>
      <div class="btn btn-block add-seg" @click="addSeg">＋ 添加分段</div>

      <div class="sect"><span class="st">路线元数据</span><span class="sa">影响技术分与风险分</span></div>
      <div class="card">
        <div class="form-label">最高海拔（m）</div>
        <input class="input" inputmode="numeric" :value="draft.meta.maxAltitude" @input="setMetaNum('maxAltitude', $event)" />

        <div class="form-label">暴露风险</div>
        <select class="picker-box" v-model.number="draft.meta.exposure">
          <option v-for="(o, i) in exposureOpts" :key="o.name" :value="i">{{ o.name }}</option>
        </select>

        <div class="form-label">下撤条件</div>
        <select class="picker-box" v-model.number="draft.meta.retreat">
          <option v-for="(o, i) in retreatOpts" :key="o.name" :value="i">{{ o.name }}</option>
        </select>

        <template v-if="draft.activityType === 'snow_mountain' || draft.activityType === 'alpine_climb'">
          <div class="form-label">高山攀登等级</div>
          <select class="picker-box" v-model="draft.meta.alpineGrade">
            <option v-for="g in alpineOpts" :key="g.key" :value="g.key">{{ g.name }}</option>
          </select>
        </template>

        <template v-for="df in detailFields" :key="df.key">
          <div class="form-label">{{ df.label }}</div>
          <select class="picker-box" :value="df.keys[df.index]" @change="setDetail(df.key, $event)">
            <option v-for="(n, i) in df.names" :key="df.keys[i]" :value="df.keys[i]">{{ n }}</option>
          </select>
          <div v-if="df.hint" class="small">{{ df.hint }}</div>
        </template>

        <div class="contact-row">
          <span>冬季 / 雨季</span>
          <input class="sw" type="checkbox" :checked="!!draft.meta.winter" @change="draft.meta.winter = $event.target.checked" />
        </div>
        <div class="contact-row">
          <span>路线涉及雪线以上</span>
          <input class="sw" type="checkbox" :checked="!!draft.meta.aboveSnowline" @change="draft.meta.aboveSnowline = $event.target.checked" />
        </div>
      </div>
    </template>

    <!-- ============ Step3 装备整备 ============ -->
    <template v-if="step === 3">
      <div class="sect"><span class="st"><TIcon name="sparkle" /> 推荐装备</span><span class="sa">按评级与季节自动生成 · 点按加入</span></div>
      <div class="card">
        <div v-for="s in suggestions" :key="s.id" class="sug-row">
          <div class="col flex-1">
            <span class="sug-name">{{ s.name }}</span>
            <span class="small">{{ s.category }} · {{ s.level === 'required' ? '必备' : s.level === 'recommended' ? '建议' : '可选' }}</span>
          </div>
          <span class="chip" :class="s.added ? 'chip-done' : 'chip-accent'" @click="addSuggestion(s.name)">{{ s.added ? '已加入' : '＋ 加入' }}</span>
        </div>
        <div v-if="!suggestions.length" class="small">暂无推荐</div>
      </div>

      <div class="card">
        <div class="form-label">关联行囊</div>
        <select class="picker-box" :value="packIndex" @change="setPack($event)">
          <option v-for="(l, i) in packLabels" :key="l" :value="i">{{ l }}</option>
        </select>
      </div>

      <!-- ===== 食物补给单：独立录入（重量 / 体积 / 热量）===== -->
      <div class="card">
        <div class="sec-title"><span class="dot"></span>食物补给单</div>
        <div class="small" style="margin: -2px 0 10px">
          单独录入、单独计算、单独食用。重量与体积一并计入总背负；出发后每吃掉一份，负重回落、背包空间释放。食品 / 饮品录在这里，手机证件等请录到下方随身物资。
        </div>

        <div v-if="customView.foods.length" class="supply-sum">
          <div class="ss-cell"><span class="ss-k">补给项</span><span class="ss-v">{{ customView.foods.length }}</span></div>
          <div class="ss-cell"><span class="ss-k">总重</span><span class="ss-v">{{ customView.foodKg }} kg</span></div>
          <div class="ss-cell"><span class="ss-k">总体积</span><span class="ss-v">{{ customView.foodVolL }} L</span></div>
          <div class="ss-cell"><span class="ss-k">总热量</span><span class="ss-v">{{ customView.foodKcal }} kcal</span></div>
        </div>

        <div class="custom-list">
          <div v-for="it in customView.foods" :key="'f' + it.idx" class="custom-item">
            <div class="ci-l">
              <span class="ci-key">{{ it.name }}</span>
              <span class="ci-sub">{{ it.spec }}</span>
            </div>
            <span class="ci-qty">x{{ it.qty }}</span>
            <div class="ci-del" @click="removeCustom(it.idx)">×</div>
          </div>
          <div v-if="!customView.foods.length" class="custom-empty">暂无补给，添加食品 / 饮品</div>
        </div>

        <div class="row" style="margin-top: 12px">
          <input class="input flex-1" placeholder="补给名，如 士力架 / 能量胶" v-model="customKey" />
          <input class="input" style="width: 78px" inputmode="numeric" placeholder="份数" v-model="customQty" />
        </div>
        <div class="row" style="margin-top: 10px">
          <input class="input flex-1" inputmode="decimal" placeholder="单份重量 g" v-model="customWeight" />
          <input class="input flex-1" inputmode="decimal" placeholder="单份体积 L" v-model="customVolume" />
          <input class="input flex-1" inputmode="numeric" placeholder="热量 kcal" v-model="customKcal" />
        </div>
        <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="addCustom">＋ 添加（按可食用性自动归类）</div>
        <div class="small" style="margin-top: 8px">重量 / 体积 / 热量留空时，若命中内置补给库（士力架、能量胶、饮用水…）会自动带出标准值。</div>
      </div>

      <!-- ===== 随身物资（非食用 · 仅计重）===== -->
      <div class="card">
        <div class="sec-title"><span class="dot"></span>随身物资（非食用 · 仅计重）</div>
        <div class="small" style="margin: -2px 0 10px">手机、身份证、头灯、充电宝等。计入总背负重量，但不可食用。</div>
        <div class="custom-list">
          <div v-for="it in customView.carries" :key="'c' + it.idx" class="custom-item">
            <div class="ci-l">
              <span class="ci-key">{{ it.name }}</span>
              <span class="ci-sub">{{ it.spec }}</span>
            </div>
            <span class="ci-qty">x{{ it.qty }}</span>
            <div class="ci-del" @click="removeCustom(it.idx)">×</div>
          </div>
          <div v-if="!customView.carries.length" class="custom-empty">暂无随身物资</div>
        </div>
        <div v-if="customView.carryKg > 0" class="supply-sum" style="margin-top: 12px">
          <div class="ss-cell"><span class="ss-k">随身总重</span><span class="ss-v">{{ customView.carryKg }} kg</span></div>
        </div>
      </div>
    </template>

    <!-- ============ Step4 确认保存 ============ -->
    <template v-if="step === 4">
      <div class="card">
        <div class="sum-title">{{ draft.name || '未命名行程' }}</div>
        <div class="kv"><span class="k">活动类型</span><span class="v">{{ activityTypeName }}</span></div>
        <div class="kv"><span class="k">路线</span><span class="v">{{ draft.route || '未指定' }}</span></div>
        <div class="kv"><span class="k">出发</span><span class="v">{{ draft.plannedDate }} {{ draft.startTime }}</span></div>
        <template v-if="calc">
          <div class="kv"><span class="k">行程</span><span class="v">{{ calc.distance }}km · ↑{{ calc.ascent }}m · {{ calc.days }}天 · 含休息 {{ calc.planH }}h</span></div>
          <div class="kv">
            <span class="k">专业评级</span>
            <span class="v" :style="{ color: calc.diffColor }">{{ calc.diffEn }} {{ calc.diffName }}（{{ calc.diffScore }} 分）</span>
          </div>
          <div class="kv"><span class="k">评分构成</span><span class="v">强度 {{ calc.diffI }} + 技术 {{ calc.diffT }} + 风险 {{ calc.diffR }}</span></div>
        </template>
        <div v-else class="kv"><span class="k">难度</span><span class="v">{{ diffLabel }}</span></div>
        <div v-if="detailText" class="kv"><span class="k">细分难度</span><span class="v">{{ detailText }}</span></div>
        <div class="kv"><span class="k">装备</span><span class="v">行囊 {{ draft.gearPackId ? '已关联' : '未关联' }} · 补给 {{ customView.foods.length }} 项 · 随身 {{ customView.carries.length }} 项</span></div>
        <div v-if="draft.notes" class="kv"><span class="k">备注</span><span class="v">{{ draft.notes }}</span></div>
      </div>

      <!-- 出发简报：远征引擎实时计算 -->
      <div v-if="briefing" class="card briefing-card">
        <div class="briefing-title"><TIcon name="signal" /> 出发简报</div>
        <div class="briefing-sub">基于 Pandolf 负重方程 · ACSM 出汗率 · ISSN 碳水阶梯 · 海拔 VO₂max 衰减</div>

        <div class="briefing-row"><span class="br-k"><TIcon name="timer" /> 预计耗时</span><span class="br-v">{{ briefing.pace.totalLabel }}</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="flame" /> 能耗</span><span class="br-v">{{ briefing.energy.totalKcal }} kcal · {{ briefing.energy.perHourKcal }}/h</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="droplet" /> 需水</span><span class="br-v">{{ briefing.fluid.totalL }} L · 出汗 {{ briefing.fluid.sweatRateLh }} L/h</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="food" /> 碳水</span><span class="br-v">{{ briefing.fuel.carbTotal }} g · {{ briefing.fuel.carbPerHour }} g/h</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="salt" /> 钠</span><span class="br-v">{{ briefing.fuel.sodiumTotal }} mg</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="backpack" /> 负重</span><span class="br-v">{{ briefing.load.packKg }} kg = {{ briefing.load.pctOfBody }}% · {{ briefing.load.verdict }}</span></div>
        <div class="briefing-row"><span class="br-k"><TIcon name="alert" /> 综合风险</span><span class="br-v" :style="{ color: briefing.overallColor }">{{ briefing.overallRisk }}</span></div>

        <div class="briefing-supplies">
          <div class="bs-title"><TIcon name="package" /> 物资建议清单</div>
          <div class="bs-row"><span class="bs-k">水</span><span class="bs-v">{{ briefing.supplies.water.carryL }} L / {{ briefing.supplies.water.weightKg }} kg</span></div>
          <div class="bs-row"><span class="bs-k">能量胶</span><span class="bs-v">{{ briefing.supplies.carb.gels }} 支</span></div>
          <div class="bs-row"><span class="bs-k">能量棒</span><span class="bs-v">{{ briefing.supplies.carb.bars }} 条</span></div>
          <div class="bs-row"><span class="bs-k">盐丸</span><span class="bs-v">{{ briefing.supplies.sodium.saltCaps }} 粒</span></div>
        </div>

        <div v-if="briefing.risks && briefing.risks.length" class="briefing-risks">
          <div class="br-title">风险提示</div>
          <div v-for="r in briefing.risks" :key="r.text" class="briefing-risk" :class="r.level">
            <span><TIcon :name="ticon(r.icon)" /></span><span>{{ r.text }}</span>
          </div>
        </div>
      </div>

      <div class="disclaimer"><TIcon name="alert" /> 评级由量化模型自动计算，仅供行程参考；户外运动存在固有风险，请如实评估自身能力，量力而行。</div>
    </template>

    <div v-if="stepErr" class="err-bar"><TIcon name="alert" /> {{ stepErr }}</div>
    <div class="foot-blank"></div>

    <!-- ============ 底部导航 ============ -->
    <div class="bar">
      <div v-if="step > 1" class="btn flex-1" @click="prev">‹ 上一步</div>
      <div v-if="step < 4" class="btn btn-primary flex-1" @click="next">下一步 ›</div>
      <div v-else class="btn btn-primary flex-1" @click="save"><TIcon name="save" /> 保存行程</div>
    </div>

    <!-- 粘贴 GPX 文本（小程序用 editable modal 只能单行；这里换成多行输入，否则整份 GPX 根本贴不进来） -->
    <div v-if="pasteOpen" class="paste-mask" @click.self="pasteOpen = false">
      <div class="paste-box">
        <div class="paste-title">粘贴 GPX 文本</div>
        <textarea class="paste-ta" v-model="pasteText" placeholder="将 .gpx 文件内容粘贴到这里（需包含 <gpx 标签）"></textarea>
        <div class="row" style="margin-top: 10px">
          <div class="btn flex-1" @click="pasteOpen = false">取消</div>
          <div class="btn btn-primary flex-1" @click="confirmPaste">解析</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import {
  plan as planMod, constants as C, quant as Q, difficulty as D,
  dao as daoMod, biz as bizMod, expedition as E, gpx as GPX, pro as P, call,
} from '../bridge.js'
import { ticon } from '../utils/ticon.js'
import { isDark } from '../theme.js'
import Track3DCanvas from '../components/Track3DCanvas.vue'

const route = useRoute()
const router = useRouter()

/* ==================== 静态枚举 ==================== */
function pad(n) {
  return String(n).padStart(2, '0')
}
function todayStr(offsetDays) {
  const d = new Date()
  d.setDate(d.getDate() + (offsetDays || 0))
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

// 注意：ACTIVITY_KEYS 是数组常量不是函数，不能走 call()（call 只执行函数，
// 传数组会直接返回兜底值，导致「活动类型」下拉空白）。
// 命名必须与模板一致（模板里用的是 actOpts）。
const ACT_KEYS = Array.isArray(planMod.ACTIVITY_KEYS) ? planMod.ACTIVITY_KEYS : []
const actOpts = ACT_KEYS.map((k) => {
  const a = (C.ACTIVITY_TYPES || []).find((x) => x.key === k)
  return {
    key: k,
    name: a ? a.name : k,
    icon: ticon(call(planMod.activityIcon, 'boot', k)),
    quant: a ? !!a.quant : false,
  }
})

const diffOpts = C.DIFFICULTIES || []
const terrainOpts = C.TERRAIN_TYPES || []
const terrainKeys = terrainOpts.map((t) => t.key)
const terrainNames = terrainOpts.map((t) => t.name)
const exposureOpts = C.EXPOSURE_OPTS || []
const retreatOpts = C.RETREAT_OPTS || []
const alpineOpts = C.ALPINE_GRADES || []
const envForecastNames = ['晴', '多云', '雨', '雪', '雷暴']
const envForecastKeys = ['sunny', 'cloudy', 'rain', 'snow', 'storm']
const stepTitles = ['基础信息', '行程量化', '装备整备', '确认保存']

/* ==================== 草稿 ==================== */
function newSeg(index) {
  return {
    id: 'seg_' + Date.now().toString(36) + '_' + index,
    name: '第 ' + (index + 1) + ' 段',
    start: '',
    end: '',
    distance: 10,
    ascent: 500,
    descent: 0,
    terrain: 'dirt',
    dayIndex: 1,
    water: false,
    retreat: false,
    checkpoints: [],
  }
}

function defaultDraft() {
  return {
    name: '',
    activityType: 'hike_day',
    route: '',
    plannedDate: todayStr(7),
    startTime: '07:00',
    notes: '',
    difficultyKey: 'l3',
    segments: [newSeg(0)],
    meta: { maxAltitude: 0, exposure: 0, retreat: 0, winter: false, aboveSnowline: false, alpineGrade: '', detail: {} },
    gearPackId: null,
    customGear: [],
    env: {
      tempC: 20, humidity: 55, windKph: 10, precipMm: 0, altitudeM: 0,
      forecast: 'sunny', thunderstorm: false, source: 'manual', capturedAt: null,
    },
    gpx: {
      fileName: '', source: 'manual', pointCount: 0,
      totalKm: 0, ascentM: 0, descentM: 0,
      maxEleM: 0, minEleM: 0, hasEle: false,
      locked: false, sampledPoints: [],
    },
  }
}

const step = ref(1)
const stepErr = ref('')
const editingId = ref('')
const draft = reactive(defaultDraft())

const packs = ref([])
const packLabels = computed(() => ['不关联（自定义）'].concat(
  packs.value.map((p) => p.name + ' (' + (Array.isArray(p.items) ? p.items.length : 0) + ' 件)')
))
const pasteOpen = ref(false)
const pasteText = ref('')

/* ==================== 派生计算 ==================== */
const isQuant = computed(() => !!call(planMod.isQuantType, true, draft.activityType))
const t3dTheme = computed(() => (isDark.value ? 'dark' : 'light'))

const activityTypeName = computed(() => {
  const a = actOpts.find((x) => x.key === draft.activityType)
  return a ? a.name : draft.activityType
})
const diffLabel = computed(() => {
  const d = diffOpts.find((x) => x.key === draft.difficultyKey)
  return d ? d.name + ' ' + d.en : ''
})

function statsOpts() {
  return {
    heavyCamping: draft.activityType === 'hike_camping',
    maxAltitude: Number(draft.meta.maxAltitude) || 0,
    winter: !!draft.meta.winter,
    startTime: draft.startTime,
  }
}

function difficultyInput() {
  const stats = call(Q.computeRouteStats, { totalDistance: 0, totalAscent: 0, days: 1 }, draft.segments, statsOpts()) || {}
  let maxGrade = 1
  draft.segments.forEach((s) => {
    const t = terrainOpts.find((x) => x.key === s.terrain)
    const g = t ? t.grade : 1
    if (g > maxGrade) maxGrade = g
  })
  return {
    distance: stats.totalDistance || 0,
    ascent: stats.totalAscent || 0,
    days: stats.days || 1,
    maxGrade,
    maxAltitude: Number(draft.meta.maxAltitude) || 0,
    aboveSnowline: !!draft.meta.aboveSnowline,
    alpineGrade: draft.meta.alpineGrade || '',
    detail: draft.meta.detail || {},
    exposure: Number(draft.meta.exposure) || 0,
    retreat: Number(draft.meta.retreat) || 0,
    winter: !!draft.meta.winter,
  }
}

const calc = computed(() => {
  if (!isQuant.value) return null
  const stats = call(Q.computeRouteStats, null, draft.segments, statsOpts())
  if (!stats) return null
  const d = call(Q.computeDifficultyScore, null, difficultyInput())
  if (!d) return null
  return {
    distance: stats.totalDistance,
    ascent: stats.totalAscent,
    descent: stats.totalDescent,
    walkH: stats.totalDurationH,
    planH: stats.totalPlanH,
    days: stats.days,
    modifier: stats.modifier,
    diffEn: d.levelEn,
    diffName: d.levelName,
    diffColor: d.levelColor,
    diffScore: d.score,
    diffI: d.I,
    diffT: d.T,
    diffR: d.R,
    // 补：suggestGear 读的是 rating.levelKey，微信版这里漏带，
    // 导致「推荐装备」永远按兜底等级生成。带上是纯修 bug，不改版式。
    levelKey: d.levelKey,
  }
})

const segs = computed(() => draft.segments.map((s) => {
  let ti = terrainKeys.indexOf(s.terrain)
  if (ti < 0) ti = 0
  return {
    id: s.id, name: s.name, start: s.start, end: s.end,
    distance: s.distance, ascent: s.ascent, descent: s.descent,
    terrain: s.terrain, water: s.water, retreat: s.retreat,
    terrainIndex: ti, terrainName: terrainNames[ti] || s.terrain,
  }
}))

const detailFields = computed(() => (call(D.detailFieldsFor, [], draft.activityType) || []).map((f) => {
  const cur = (draft.meta.detail || {})[f.key]
  let idx = f.keys.indexOf(cur)
  if (idx < 0) idx = 0
  return { key: f.key, label: f.label, hint: f.hint, names: f.names, keys: f.keys, index: idx }
}))

const detailLines = computed(() => call(D.detailSummary, [], {
  activityType: draft.activityType,
  detail: draft.meta.detail || {},
  alpineGrade: draft.meta.alpineGrade || '',
}) || [])
const detailText = computed(() => detailLines.value.map((x) => x.label + ' ' + x.value).join(' · '))

const suggestions = computed(() => {
  if (step.value < 3) return []
  let rating = calc.value
  if (!rating) {
    const r = call(planMod.computeRating, null, draft.activityType, draft.segments, draft.meta, draft.difficultyKey)
    rating = r && r.rating ? r.rating : null
  }
  if (!rating) return []
  const month = Number(String(draft.plannedDate || '').slice(5, 7)) || (new Date().getMonth() + 1)
  let maxGrade = 1
  draft.segments.forEach((s) => {
    const t = terrainOpts.find((x) => x.key === s.terrain)
    if (t && t.grade > maxGrade) maxGrade = t.grade
  })
  const list = call(planMod.suggestGear, [], draft.activityType, rating, month, {
    distance: calc.value ? calc.value.distance : 0,
    days: calc.value ? calc.value.days : 1,
    maxAltitude: Number(draft.meta.maxAltitude) || 0,
    hasSnow: maxGrade >= 4 && (!!draft.meta.aboveSnowline || draft.activityType === 'snow_mountain'),
  }) || []
  return list.map((g) => ({
    id: g.id,
    name: g.name,
    category: g.category,
    level: g.level,
    added: (draft.customGear || []).some((x) => x.key === g.name),
  }))
})

function estimatePackWeight() {
  let w = 0
  if (draft.gearPackId) {
    const pack = packs.value.find((p) => p.id === draft.gearPackId)
    if (pack && Array.isArray(pack.items)) {
      pack.items.forEach((it) => { w += ((Number(it.weightG) || 0) / 1000) * (Number(it.qty) || 1) })
    }
  }
  ;(draft.customGear || []).forEach((g) => { w += ((Number(g.weightG) || 0) / 1000) * (Number(g.qty) || 1) })
  return Math.round(w * 10) / 10 || 8
}

const briefing = computed(() => {
  if (!isQuant.value) return null
  const me = call(bizMod.currentUser, null)
  const profile = (me && me.profile) || {}
  const c = calc.value
  const terrainKey = (draft.segments[0] && draft.segments[0].terrain) || 'dirt'
  return call(E.tripBriefing, null, {
    activityType: draft.activityType,
    distanceKm: c ? c.distance : 0,
    ascentM: c ? c.ascent : 0,
    descentM: c ? c.descent : 0,
    days: c ? c.days : 1,
    weightKg: profile.bodyWeightKg || 65,
    loadKg: estimatePackWeight(),
    age: profile.age || 30,
    restingHR: profile.restingHR || 60,
    tempC: draft.env.tempC,
    humidity: draft.env.humidity,
    windKph: draft.env.windKph,
    precipMm: draft.env.precipMm,
    altitudeM: draft.env.altitudeM || (Number(draft.meta.maxAltitude) || 0),
    thunderstorm: !!draft.env.thunderstorm,
    terrainKey,
    fitness: profile.fitness || 'normal',
    hasPoles: true,
  })
})

const customView = computed(() => {
  const foods = []
  const carries = []
  let foodKg = 0
  let carryKg = 0
  let foodKcal = 0
  let foodVolL = 0
  ;(draft.customGear || []).forEach((g, idx) => {
    const it = call(P.makeSupplyItem, null, {
      key: g.key, name: g.name || g.key, cat: g.cat, unit: g.unit,
      qty: g.qty || 1, used: 0,
      weightG: g.weightG, volumeL: g.volumeL, kcal: g.kcal,
    })
    if (!it) return
    const row = {
      idx,
      key: g.key,
      name: it.name,
      qty: it.qty,
      unit: it.unit,
      weightG: it.weightG,
      volumeL: it.volumeL,
      kcal: it.kcal,
      spec: (it.weightG > 0 ? it.weightG + 'g' : '未计重')
        + (it.volumeL > 0 ? ' · ' + it.volumeL + 'L' : '')
        + (it.kcal > 0 ? ' · ' + it.kcal + 'kcal' : ''),
    }
    if (call(P.itemEdible, false, it)) {
      foods.push(row)
      foodKg += (it.weightG * it.qty) / 1000
      foodVolL += it.volumeL * it.qty
      foodKcal += it.kcal * it.qty
    } else {
      carries.push(row)
      carryKg += (it.weightG * it.qty) / 1000
    }
  })
  const r2 = (v) => Math.round(v * 100) / 100
  return {
    foods, carries,
    foodKg: r2(foodKg),
    carryKg: r2(carryKg),
    foodKcal: Math.round(foodKcal),
    foodVolL: r2(foodVolL),
  }
})

const gpxTotalKm = computed(() => (Math.round((Number(draft.gpx.totalKm) || 0) * 10) / 10))
const gpxLocked = computed(() => !!(draft.gpx && draft.gpx.locked && draft.gpx.pointCount > 0))

/* GPX 立体轨迹图入参：没有平面坐标（x/y）的老数据退化成一条直线幕帘，不会为空 */
const gpxTrack = computed(() => {
  const sp = (draft.gpx && draft.gpx.sampledPoints) || []
  if (sp.length < 2) return null
  const pts = sp.map((p) => {
    const o = { km: Number(p.km) || 0, ele: Number(p.ele) || 0 }
    if (isFinite(Number(p.x)) && isFinite(Number(p.y))) {
      o.x = Number(p.x)
      o.y = Number(p.y)
    }
    return o
  }).sort((a, b) => a.km - b.km)
  let minEle = Infinity
  let maxEle = -Infinity
  pts.forEach((p) => {
    if (p.ele < minEle) minEle = p.ele
    if (p.ele > maxEle) maxEle = p.ele
  })
  return {
    points: pts,
    minEle: Math.round(minEle),
    maxEle: Math.round(maxEle),
    axisKm: Math.round(pts[pts.length - 1].km * 10) / 10,
  }
})

const packIndex = computed(() => {
  if (!draft.gearPackId) return 0
  const i = packs.value.findIndex((p) => p.id === draft.gearPackId)
  return i >= 0 ? i + 1 : 0
})

/* ==================== 字段读写 ==================== */
function setEnvNum(field, e) {
  const v = Number(e.target.value)
  draft.env[field] = isFinite(v) ? v : 0
}
function setForecast(e) {
  draft.env.forecast = e.target.value
  draft.env.thunderstorm = draft.env.forecast === 'storm'
}
function setDetail(field, e) {
  if (!draft.meta.detail) draft.meta.detail = {}
  draft.meta.detail[field] = e.target.value
}
function setMetaNum(field, e) {
  const v = Number(e.target.value)
  draft.meta[field] = isNaN(v) ? 0 : v
}
function setSegNum(idx, field, e) {
  if (gpxLocked.value) {
    toast('里程与爬升由 GPX 自动计算')
    return
  }
  const v = Number(e.target.value)
  draft.segments[idx][field] = isNaN(v) ? 0 : v
}
function setSegTerrain(idx, e) {
  draft.segments[idx].terrain = e.target.value
}
function setPack(e) {
  const idx = Number(e.target.value) || 0
  draft.gearPackId = idx > 0 && packs.value[idx - 1] ? packs.value[idx - 1].id : null
}

/** 细分难度：把「界面上显示的第一项」真正写进 draft，
 *  否则显示值与参与评级的值不一致（微信版就是显示 A 实际用空值算）。 */
function seedDetail() {
  if (!draft.meta.detail) draft.meta.detail = {}
  ;(call(D.detailFieldsFor, [], draft.activityType) || []).forEach((f) => {
    const cur = draft.meta.detail[f.key]
    if (!cur || f.keys.indexOf(cur) < 0) draft.meta.detail[f.key] = f.keys[0]
  })
}

watch(() => draft.activityType, () => { seedDetail() }, { immediate: true })

/* ==================== 分段增删 ==================== */
function addSeg() {
  draft.segments.push(newSeg(draft.segments.length))
  const g = draft.gpx
  if (g && g.locked && g.pointCount > 0) applyGpxToSegments()
}
function delSeg(idx) {
  if (draft.segments.length <= 1) {
    toast('至少保留 1 段')
    return
  }
  draft.segments.splice(idx, 1)
  const g = draft.gpx
  if (g && g.locked && g.pointCount > 0) applyGpxToSegments()
}

/* ==================== 补给 / 物资录入 ==================== */
const customKey = ref('')
const customQty = ref('1')
const customWeight = ref('')
const customVolume = ref('')
const customKcal = ref('')

function addCustom() {
  const k = String(customKey.value || '').trim()
  if (!k) {
    toast('请输入物资名')
    return
  }
  const q = Math.max(1, Math.round(Number(customQty.value) || 1))
  /* 留空要传 undefined，不能传 0。
     makeSupplyItem 里 raw.weightG !== undefined 就算「用户显式指定」，
     显式传 0 会把补给库标准值（士力架 51g / 250kcal）盖成 0 ——
     界面文案承诺的「留空自动带出标准值」就失效了（微信版原样存在此问题）。 */
  const numOrUndef = (v) => {
    const s = String(v == null ? '' : v).trim()
    if (s === '') return undefined
    const n = Number(s)
    return isFinite(n) ? n : undefined
  }
  const wRaw = numOrUndef(customWeight.value)
  const vRaw = numOrUndef(customVolume.value)
  const kRaw = numOrUndef(customKcal.value)
  const wG = wRaw || 0
  const vL = vRaw || 0
  const kc = kRaw || 0
  const info = call(P.makeSupplyItem, null, {
    key: k, name: k, qty: q, used: 0,
    weightG: wRaw, volumeL: vRaw, kcal: kRaw,
  })
  const arr = (draft.customGear || []).slice()
  const exist = arr.find((x) => x.key === k)
  if (exist) {
    exist.qty = (Number(exist.qty) || 0) + q
    if (wG > 0) exist.weightG = wG
    if (vL > 0) exist.volumeL = vL
    if (kc > 0) exist.kcal = kc
  } else {
    arr.push({
      key: k, name: k, qty: q,
      cat: info ? info.cat : 'food',
      unit: info ? info.unit : '份',
      weightG: wG > 0 ? wG : (info ? info.weightG : 0),
      volumeL: vL > 0 ? vL : (info ? info.volumeL : 0),
      kcal: kc > 0 ? kc : (info ? info.kcal : 0),
    })
  }
  draft.customGear = arr
  customKey.value = ''
  customQty.value = '1'
  customWeight.value = ''
  customVolume.value = ''
  customKcal.value = ''
  toast(info && call(P.itemEdible, false, info) ? '已加入食物补给单' : '已加入随身物资')
}
function removeCustom(idx) {
  const arr = (draft.customGear || []).slice()
  arr.splice(idx, 1)
  draft.customGear = arr
}
function addSuggestion(name) {
  if (!name) return
  const arr = (draft.customGear || []).slice()
  const exist = arr.find((x) => x.key === name)
  if (exist) exist.qty = (Number(exist.qty) || 0) + 1
  else arr.push({ key: name, name, qty: 1, cat: 'gear', unit: '件', weightG: 0, volumeL: 0, kcal: 0 })
  draft.customGear = arr
}

/* ==================== GPX 导入 ==================== */
function onImportGpxFile() {
  wx.chooseMessageFile({
    type: 'file',
    count: 1,
    success(res) {
      const f = res.tempFiles && res.tempFiles[0]
      if (!f) {
        toast('未读取到文件')
        return
      }
      let content = ''
      try {
        content = wx.getFileSystemManager().readFileSync(f.path, 'utf8')
      } catch (e) {
        toast('读取失败，试试粘贴文本')
        return
      }
      if (String(content).indexOf('<gpx') < 0) {
        toast('这个文件不是 GPX 格式')
        return
      }
      parseAndFillGpx(content, f.name || '未命名.gpx', 'upload')
    },
    fail(err) {
      const msg = String((err && err.errMsg) || '')
      if (msg.indexOf('cancel') >= 0) return
      wx.showModal({
        title: '没找到 GPX 文件',
        content: '选文件时只读取 .gpx 轨迹文件。若文件不便选择，请改用「粘贴 GPX 文本」。',
        showCancel: false,
        confirmText: '知道了',
      })
    },
  })
}

function openPaste() {
  pasteText.value = ''
  pasteOpen.value = true
}
function confirmPaste() {
  const content = String(pasteText.value || '').trim()
  if (!content || content.indexOf('<gpx') < 0) {
    toast('未识别到 GPX 内容')
    return
  }
  pasteOpen.value = false
  parseAndFillGpx(content, '粘贴.gpx', 'manual')
}

/** GPX 解析 → 写入 draft.gpx（解析/统计/投影/采样全在 utils/gpx.js，此处只做落库与提示） */
function parseAndFillGpx(content, name, source) {
  const r = call(GPX.analyze, null, content)
  if (!r) {
    toast('GPX 解析失败')
    return
  }
  if (!r.ok) {
    toast(call(GPX.errorText, 'GPX 解析失败', r.error))
    return
  }
  draft.gpx = {
    fileName: String(name || '轨迹').slice(0, 80),
    source,
    pointCount: r.pointCount,
    totalKm: r.totalKm,
    ascentM: r.ascentM,
    descentM: r.descentM,
    maxEleM: r.maxEleM,
    minEleM: r.minEleM,
    hasEle: r.hasEle,
    locked: true, // 导入即锁定：里程/爬升/下降全部由轨迹计算，不再手动填写
    sampledPoints: r.sampledPoints,
  }
  applyGpxToSegments()
  navigator.vibrate && navigator.vibrate(15)
  toast(r.hasEle ? '已计算 ↑' + r.ascentM + 'm ↓' + r.descentM + 'm' : '已计算里程（该文件无海拔数据）')
}

/** 按 GPX 结果自动回填分段里程 / 爬升 / 下降 + 最高海拔 */
function applyGpxToSegments() {
  const g = draft.gpx
  if (!g || !g.pointCount) return
  const segsArr = (draft.segments && draft.segments.length) ? draft.segments : [newSeg(0)]
  const km = Number(g.totalKm) || 0
  const asc = Number(g.ascentM) || 0
  const desc = Number(g.descentM) || 0

  if (segsArr.length === 1) {
    segsArr[0].distance = Math.round(km * 100) / 100
    segsArr[0].ascent = Math.round(asc)
    segsArr[0].descent = Math.round(desc)
  } else {
    /* 多段：按各段既有里程占比分摊（全部为 0 时均分），末段吸收取整误差 */
    let w = segsArr.map((s) => Math.max(0, Number(s.distance) || 0))
    let sum = w.reduce((a, b) => a + b, 0)
    if (sum <= 0) {
      w = segsArr.map(() => 1)
      sum = segsArr.length
    }
    let accKm = 0
    let accAsc = 0
    let accDesc = 0
    segsArr.forEach((s, i) => {
      const last = i === segsArr.length - 1
      const r = w[i] / sum
      s.distance = last ? Math.round((km - accKm) * 100) / 100 : Math.round(km * r * 100) / 100
      s.ascent = last ? (asc - accAsc) : Math.round(asc * r)
      s.descent = last ? (desc - accDesc) : Math.round(desc * r)
      if (s.distance < 0) s.distance = 0
      if (s.ascent < 0) s.ascent = 0
      if (s.descent < 0) s.descent = 0
      accKm += s.distance
      accAsc += s.ascent
      accDesc += s.descent
    })
  }
  draft.segments = segsArr

  /* 最高海拔自动带入（影响技术分与风险分）；只在更高时覆盖 */
  if (g.hasEle && g.maxEleM > 0) {
    if (g.maxEleM > (Number(draft.meta.maxAltitude) || 0)) draft.meta.maxAltitude = g.maxEleM
    if (!(Number(draft.env.altitudeM) > 0)) draft.env.altitudeM = g.maxEleM
  }
}

function recalcFromGpx() {
  const g = draft.gpx
  if (!g || !g.pointCount) {
    toast('请先导入 GPX')
    return
  }
  g.locked = true
  applyGpxToSegments()
  toast('已按轨迹重算')
}
function unlockGpx() {
  if (!draft.gpx || !draft.gpx.pointCount) return
  draft.gpx.locked = false
  toast('已切换为手动填写')
}
function relockGpx() {
  if (!draft.gpx || !draft.gpx.pointCount) return
  recalcFromGpx()
}
function clearGpx() {
  wx.showModal({
    title: '移除轨迹',
    content: '移除后分段里程 / 爬升 / 下降将保留当前数值，可手动修改。',
    success(res) {
      if (!res.confirm) return
      draft.gpx = {
        fileName: '', source: 'manual', pointCount: 0,
        totalKm: 0, ascentM: 0, descentM: 0,
        maxEleM: 0, minEleM: 0, hasEle: false,
        locked: false, sampledPoints: [],
      }
    },
  })
}

/* ==================== 步骤流转与校验 ==================== */
function step1Valid() {
  if (!String(draft.name || '').trim()) return '请填写行程名称'
  if (!String(draft.route || '').trim()) return '请填写路线 / 目的地'
  return ''
}
function step2Valid() {
  if (!isQuant.value) return ''
  const ok = draft.segments.some((s) => Number(s.distance) > 0)
  return ok ? '' : '至少需要 1 段有效里程（>0km）'
}

function next() {
  let err = ''
  if (step.value === 1) err = step1Valid()
  else if (step.value === 2) err = step2Valid()
  if (err) {
    stepErr.value = err
    toast(err)
    return
  }
  stepErr.value = ''
  let n = step.value + 1
  if (step.value === 1 && !isQuant.value) n = 3 // 非量化类型跳过行程量化
  step.value = n
}
function prev() {
  let p = step.value - 1
  if (step.value === 3 && !isQuant.value) p = 1
  step.value = Math.max(1, p)
  stepErr.value = ''
}

/* ==================== 装载与保存 ==================== */
function loadPacks() {
  const me = call(bizMod.currentUser, null)
  if (!me) {
    packs.value = []
    return
  }
  const gp = daoMod.daoGearPack
  const list = gp && typeof gp.listByOwner === 'function' ? call(gp.listByOwner.bind(gp), [], me.id) : []
  packs.value = Array.isArray(list) ? list : []
}

function loadPlan(id) {
  const p = call(planMod.planGet, null, id)
  if (!p) {
    toast('行程不存在')
    return
  }
  const base = defaultDraft()
  draft.name = p.name || ''
  draft.activityType = p.activityType || 'hike_day'
  draft.route = p.route || ''
  draft.plannedDate = p.plannedDate || todayStr(7)
  draft.startTime = p.startTime || '07:00'
  draft.notes = p.notes || ''
  draft.difficultyKey = p.difficultyKey || 'l3'
  draft.segments = (p.segments && p.segments.length) ? JSON.parse(JSON.stringify(p.segments)) : [newSeg(0)]
  draft.meta = Object.assign(base.meta, p.meta || {})
  draft.gearPackId = p.gearPackId || null
  draft.customGear = (p.customGear || []).slice()
  draft.env = Object.assign(base.env, p.env || {})
  draft.gpx = Object.assign(base.gpx, p.gpx || {})
}

function save() {
  const me = call(bizMod.currentUser, null)
  if (!me) {
    toast('请先登录')
    return
  }
  const err = step1Valid() || step2Valid()
  if (err) {
    toast(err)
    return
  }
  const input = {
    name: draft.name,
    activityType: draft.activityType,
    route: draft.route,
    plannedDate: draft.plannedDate,
    startTime: draft.startTime,
    notes: draft.notes,
    difficultyKey: draft.difficultyKey,
    segments: draft.segments,
    meta: draft.meta,
    gearPackId: draft.gearPackId,
    customGear: draft.customGear,
    env: draft.env,
    gpx: draft.gpx,
  }
  const isEdit = !!editingId.value
  const rate = isEdit
    ? call(planMod.planUpdate, null, editingId.value, input)
    : call(planMod.planCreate, null, input, me.id)
  if (!rate || !rate.ok) {
    toast((rate && rate.msg) || '保存失败')
    return
  }

  /* 保存成功只做提示：行程不会自动开始。
   * 真正开始计时必须到「出发」页手动开启，避免创建即占用一个进行中的活动。 */
  const ratingTxt = calc.value
    ? (calc.value.diffEn + ' ' + calc.value.diffName + '（' + calc.value.diffScore + ' 分）')
    : ''
  toast('已保存')
  setTimeout(() => {
    wx.showModal({
      title: isEdit ? '行程已更新' : '行程已创建',
      content: (ratingTxt ? '专业评级：' + ratingTxt + '\n' : '')
        + '行程不会自动开始。需要出发时，到「出发」页选择这条行程并手动开启。',
      confirmText: '去出发页',
      cancelText: '稍后',
      success(res) {
        if (res.confirm) router.replace('/start')
        else safeBack('/plan')
      },
    })
  }, 500)
}

function toast(title) {
  wx.showToast({ title, icon: 'none', duration: 1800 })
}

const back = () => safeBack('/plan')

onMounted(() => {
  const id = route.query.id
  if (id) {
    editingId.value = String(id)
    loadPlan(String(id))
  }
  loadPacks()
})
</script>

<style scoped>
.pedit {
  padding-bottom: 96px;
}

/* ---------- 步骤指示器 ---------- */
.steps {
  display: flex;
  align-items: center;
  padding: 2px 2px 12px;
}
.step-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--card-2);
  border: 1px solid var(--line);
  color: var(--txt-3);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.25s;
}
.step-dot.on {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}
.step-dot.cur {
  background: var(--accent);
  border-color: transparent;
  color: var(--accent-ink);
}
.step-name {
  font-size: 13px;
  color: var(--txt-3);
  margin: 0 6px;
  white-space: nowrap;
}
.step-name.cur {
  color: var(--txt-1);
  font-weight: 700;
}
.step-line {
  flex: 1;
  height: 1px;
  background: var(--line);
  margin: 0 4px;
}
.step-line.on {
  background: var(--accent);
}

/* ---------- 表单 ---------- */
.form-label {
  font-size: 14px;
  color: var(--txt-2);
  font-weight: 600;
  margin: 14px 0 7px;
}
.form-label:first-child {
  margin-top: 0;
}
.req {
  color: var(--danger);
  font-weight: 700;
}
.input,
.picker-box,
.textarea {
  width: 100%;
  background: var(--bg-2);
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--txt-1);
  font-size: 15px;
  padding: 10px 12px;
  font-family: inherit;
  outline: none;
}
.input:focus,
.textarea:focus,
.picker-box:focus {
  border-color: var(--accent);
}
.picker-box {
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, var(--txt-3) 50%),
    linear-gradient(135deg, var(--txt-3) 50%, transparent 50%);
  background-position: calc(100% - 17px) 18px, calc(100% - 12px) 18px;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  padding-right: 30px;
}
.textarea {
  min-height: 74px;
  resize: vertical;
  line-height: 1.5;
}
.mini-label {
  font-size: 13px;
  color: var(--txt-3);
  margin-bottom: 6px;
  display: block;
}
.small {
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.6;
  margin-top: 6px;
}
.btn-block {
  width: 100%;
  text-align: center;
}
.sw {
  width: 20px;
  height: 20px;
  accent-color: var(--accent);
  flex: none;
}
.contact-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0 2px;
  font-size: 15px;
  color: var(--txt-1);
}

/* ---------- Step2 量化面板 ---------- */
.hero-grid {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.hcell {
  flex: 1;
  background: var(--bg-2);
  border-radius: 12px;
  padding: 11px 4px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.hnum {
  font-size: 19px;
  font-weight: 800;
  color: var(--txt-1);
  line-height: 1.15;
}
.hunit {
  font-size: 12px;
  color: var(--txt-3);
}
.hlabel {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 4px;
}
.diff-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--accent-soft);
  border: 1px solid var(--line-strong);
}
.diff-en {
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.5px;
}
.diff-score {
  font-size: 13px;
  color: var(--txt-2);
}
.diff-note {
  font-size: 13px;
  color: var(--txt-3);
  margin-top: 10px;
  line-height: 1.55;
}

.seg-card {
  border-color: var(--line-strong);
}
.seg-card .input + .input {
  margin-left: 0;
}
.add-seg {
  width: 100%;
  text-align: center;
  margin-bottom: 4px;
}
.del {
  color: var(--txt-3);
  font-size: 17px;
  padding: 8px 4px 8px 14px;
  line-height: 1;
  flex: none;
}
.del:active {
  color: var(--danger);
}
.readout {
  height: 40px;
  line-height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  color: var(--txt-1);
  font-size: 15px;
  font-weight: 700;
}
.lock-hint {
  margin-top: 10px;
  font-size: 12px;
  color: var(--accent);
}

/* ---------- Step3 装备整备 ---------- */
.sug-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
}
.sug-row:last-child {
  border-bottom: none;
}
.sug-name {
  font-size: 15px;
  color: var(--txt-1);
  font-weight: 600;
}
.chip {
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card-2);
  color: var(--txt-2);
  flex: none;
}
.chip-accent {
  border-color: var(--accent);
  color: var(--accent);
}
.chip-done {
  color: var(--txt-3);
  border-color: var(--line);
}

.custom-list {
  margin-top: 6px;
}
.custom-item {
  display: flex;
  align-items: center;
  background: var(--bg-2);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 7px;
}
.ci-l {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.ci-key {
  font-size: 14px;
  color: var(--txt-1);
}
.ci-sub {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 2px;
}
.ci-qty {
  font-size: 13px;
  color: var(--txt-2);
  margin-right: 10px;
}
.ci-del {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 90, 95, 0.14);
  color: var(--danger);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex: none;
}
.custom-empty {
  font-size: 13px;
  color: var(--txt-3);
  padding: 6px 0 10px;
}

.supply-sum {
  display: flex;
  gap: 7px;
  margin: 6px 0 12px;
}
.ss-cell {
  flex: 1;
  background: var(--bg-2);
  border-radius: 10px;
  padding: 10px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.ss-k {
  font-size: 12px;
  color: var(--txt-3);
}
.ss-v {
  font-size: 14px;
  color: var(--txt-1);
  font-weight: 700;
  margin-top: 4px;
}

/* ---------- Step4 确认 ---------- */
.sum-title {
  font-size: 19px;
  font-weight: 800;
  color: var(--txt-1);
  margin-bottom: 10px;
}
.kv .k {
  font-size: 13px;
  color: var(--txt-3);
  flex-shrink: 0;
}
.kv .v {
  font-size: 14px;
  font-weight: 600;
  text-align: right;
  word-break: break-all;
}

.disclaimer {
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.6;
  padding: 0 4px;
}

/* ---------- GPX ---------- */
.gpx-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.gpx-file {
  font-size: 14px;
  color: var(--txt-1);
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gpx-x {
  font-size: 13px;
  color: var(--danger);
  padding: 4px 11px;
  border: 1px solid var(--danger);
  border-radius: 10px;
  flex: none;
}
.gpx-stat {
  display: flex;
  gap: 14px;
  margin-top: 8px;
  font-size: 13px;
  color: var(--txt-2);
  flex-wrap: wrap;
}
.gpx-warn {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 10px 12px;
  background: rgba(240, 160, 32, 0.12);
  color: var(--warn);
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.5;
}
.gpx-mode {
  margin-top: 10px;
  font-size: 13px;
  color: var(--txt-3);
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--bg-2);
}
.gpx-mode.on {
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 700;
}
.gpx-3d {
  margin-top: 14px;
  border-radius: 12px;
  background: var(--bg-2);
  overflow: hidden;
  padding: 4px 0 2px;
}
.g3-axis {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  padding: 0 10px 6px;
}
.g3-ax {
  font-size: 12px;
  color: var(--txt-3);
}

/* ---------- 出发简报 ---------- */
.briefing-card {
  background: var(--accent-soft);
  border-color: var(--line-strong);
}
.briefing-title {
  font-size: 16px;
  color: var(--accent);
  font-weight: 700;
}
.briefing-sub {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 4px;
  line-height: 1.5;
}
.briefing-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
}
.briefing-row:last-of-type {
  border-bottom: 0;
}
.briefing-row .br-k {
  font-size: 13px;
  color: var(--txt-3);
}
.briefing-row .br-v {
  font-size: 14px;
  color: var(--txt-1);
  font-weight: 600;
  text-align: right;
}
.briefing-supplies {
  margin-top: 12px;
  background: var(--bg-2);
  border-radius: 10px;
  padding: 11px 13px;
}
.bs-title {
  font-size: 13px;
  color: var(--accent);
  font-weight: 700;
  margin-bottom: 8px;
}
.bs-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 13px;
}
.bs-row .bs-k {
  color: var(--txt-3);
}
.bs-row .bs-v {
  color: var(--txt-1);
}
.briefing-risks {
  margin-top: 12px;
}
.br-title {
  font-size: 13px;
  color: var(--danger);
  font-weight: 700;
  margin-bottom: 7px;
}
.briefing-risk {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 9px 11px;
  margin-bottom: 5px;
  border-radius: 10px;
  font-size: 13px;
}
.briefing-risk.warn {
  background: rgba(240, 160, 32, 0.12);
  color: var(--warn);
}
.briefing-risk.danger {
  background: rgba(255, 90, 95, 0.14);
  color: var(--danger);
}
.briefing-risk.info {
  background: var(--accent-soft);
  color: var(--accent);
}

/* ---------- 错误条 / 底栏 ---------- */
.err-bar {
  margin: 12px 0 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 90, 95, 0.12);
  border: 1px solid rgba(255, 90, 95, 0.35);
  color: var(--danger);
  font-size: 13px;
}
.foot-blank {
  height: 12px;
}

/* ---------- 粘贴 GPX ---------- */
.paste-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.paste-box {
  width: 100%;
  max-width: 420px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 16px;
}
.paste-title {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 10px;
}
.paste-ta {
  width: 100%;
  min-height: 140px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--txt-1);
  font-size: 13px;
  padding: 10px;
  font-family: inherit;
  resize: vertical;
  outline: none;
}
</style>
