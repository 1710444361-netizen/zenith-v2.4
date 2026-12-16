<template>
  <div class="page ts-page">
    <!-- 返回（App 端每页都要有退出按钮） -->
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">队伍状态</div>
    </div>

    <!-- ============ Header ============ -->
    <div class="ts-hero">
      <span class="emoji"><TIcon :name="ticon('location')" /></span>
      <div class="col flex-1">
        <div class="h">{{ teamName || '小队实时状态' }}</div>
        <div class="s">邀请码小队 · 队内可见 · 全本地计算</div>
      </div>
    </div>

    <!-- ============ Tab ============ -->
    <div class="ts-tabs">
      <div class="tab" :class="{ on: tab === 'depart' }" @click="switchTab('depart')">小队出发</div>
      <div class="tab" :class="{ on: tab === 'members' }" @click="switchTab('members')">队员状态</div>
      <div class="tab" :class="{ on: tab === 'search' }" @click="switchTab('search')">装备钦点</div>
    </div>

    <!-- ================================================================ -->
    <!-- 小队出发                                                          -->
    <!-- ================================================================ -->
    <template v-if="tab === 'depart'">
      <!-- 共享行程 -->
      <div v-if="sharedPlan" class="card">
        <div class="row-between">
          <div class="sec-t inline"><span class="iic"><TIcon :name="ticon('doc')" /></span> 共享计划行程</div>
          <span class="small">队长设置</span>
        </div>
        <div class="row" style="margin-top:7px">
          <span class="plan-ic"><TIcon :name="ticon(sharedPlan.icon)" /></span>
          <div class="col flex-1" style="margin-left:7px">
            <div class="plan-nm">{{ sharedPlan.name }}</div>
            <div class="small">{{ sharedPlan.route }}</div>
          </div>
          <span class="plan-badge" :style="{ color: sharedPlan.ratingColor }">{{ sharedPlan.ratingEn }}</span>
        </div>
        <div class="small" style="margin-top:5px">{{ sharedPlan.distanceKm }}km · ↑{{ sharedPlan.ascentM }}m · 含休息 {{ sharedPlan.planHours }}h</div>
      </div>
      <div v-else-if="isLeader" class="card">
        <div class="sec-t"><span class="iic"><TIcon :name="ticon('doc')" /></span> 还没有共享行程</div>
        <div class="small" style="margin-top:4px">发起出发时可关联你已整备的个人行程，全队可见量化评级与分段安排</div>
      </div>

      <!-- 个人行程转小队行程（队长专属） -->
      <div v-if="isLeader && personalPlans.length > 0" class="card convert-card">
        <div class="sec-t"><span class="iic"><TIcon :name="ticon('refresh')" /></span> 个人行程 → 小队行程</div>
        <div class="small" style="margin-top:4px;line-height:1.6">把已建好的个人行程（含分段/评级/GPX/环境）复制为小队专属行程，队长可继续编辑与发起出发</div>
        <div class="btn btn-ghost btn-block" style="margin-top:7px" @click="openConvertPicker"><span class="iic"><TIcon :name="ticon('refresh')" /></span> 选择个人行程并转换</div>
      </div>

      <!-- 未出发 -->
      <template v-if="!depart || (!depart.active && !depart.endedAt)">
        <div class="card depart-card">
          <div class="sec-t"><span class="iic"><TIcon :name="ticon('rocket')" /></span> 小队出发</div>
          <div class="small" style="margin-top:4px;line-height:1.6">
            队长发起后全队自动进入「跟随中」；每名队员可自行上报位置（队首/中段/队尾）、暂停或标记完成，全员互相可见，便于队长量化管理。
          </div>
          <div v-if="isLeader" class="btn btn-primary btn-block" style="margin-top:10px" @click="openPlanPicker"><span class="iic"><TIcon :name="ticon('rocket')" /></span> 发起小队出发</div>
          <div v-else class="small" style="margin-top:8px">等待队长发起出发…</div>
        </div>
      </template>

      <!-- 进行中 -->
      <template v-else-if="depart.active">
        <div class="card depart-card on">
          <div class="row-between">
            <div class="sec-t inline"><span class="iic"><TIcon :name="ticon('circle')" /></span> 出发进行中</div>
            <span class="elapsed">{{ depart.elapsedLabel }}</span>
          </div>
          <div class="small" style="margin-top:3px">
            {{ depart.planName ? '行程：' + depart.planName + ' · ' : '' }}开始于 {{ depart.startedAt }}
          </div>

          <!-- 我的上报 -->
          <div class="hr"></div>
          <div class="row-between" style="margin-top:4px">
            <span class="sub-t">我的状态</span>
            <span class="small">{{ myStateView.updatedLabel }}</span>
          </div>
          <div class="my-state-row">
            <select class="pos-chip" v-model.number="positionIndex" @change="onPositionChange">
              <option v-for="(p, i) in positions" :key="p.key" :value="i">{{ p.name }}</option>
            </select>
            <div class="state-chip">{{ myStateView.statusName }}</div>
          </div>
          <div class="state-btns">
            <div class="sbtn" :class="{ on: myState.status === 'following' }" @click="setMyStatus('following')">跟随中</div>
            <div class="sbtn" :class="{ on: myState.status === 'paused', pause: myState.status === 'paused' }" @click="setMyStatus('paused')">暂停</div>
            <div class="sbtn" :class="{ on: myState.status === 'finished', done: myState.status === 'finished' }" @click="setMyStatus('finished')">已完成</div>
          </div>

          <!-- 我的身体状况自报（实用，非评分） -->
          <div class="hr"></div>
          <div class="sub-t" style="margin-top:4px">我的身体状况</div>
          <div class="cond-chips">
            <div
              v-for="c in conditions"
              :key="c.key"
              class="cond-chip"
              :class="{ on: myCondition === c.key }"
              :style="myCondition === c.key ? { borderColor: c.color, color: c.color } : {}"
              @click="setCondition(c.key)"
            >{{ c.name }}</div>
          </div>

          <!-- 快捷补给上报（全队可见，与出发页消耗自动同步） -->
          <div class="sub-t" style="margin-top:7px">补给摄入上报</div>
          <div class="quick-btns">
            <div class="qbtn" @click="quickSupply('water')"><span class="iic"><TIcon :name="ticon('droplet')" /></span> +250ml 水</div>
            <div class="qbtn" @click="quickSupply('carb')"><span class="iic"><TIcon :name="ticon('candy')" /></span> +30g 碳水</div>
            <div class="qbtn" @click="quickSupply('sodium')"><span class="iic"><TIcon :name="ticon('salt')" /></span> +200mg 钠</div>
            <div class="qbtn resupply" @click="quickSupply('resupply')"><span class="iic"><TIcon :name="ticon('pin')" /></span> 补给点补充</div>
          </div>
          <div class="small" style="margin-top:4px">出发页消耗补给品时也会自动同步到这里，队长实时可见</div>

          <!-- 队长结束 -->
          <div v-if="isLeader" class="btn btn-danger btn-block" style="margin-top:12px" @click="confirmEndDeparture"><span class="iic"><TIcon :name="ticon('flag')" /></span> 结束小队出发</div>
        </div>

        <!-- 全员状态 -->
        <div class="card">
          <div class="row-between">
            <div class="sec-t inline"><span class="iic"><TIcon :name="ticon('people')" /></span> 全员状态</div>
            <span class="small">{{ memberStates.length }} 人</span>
          </div>
          <div v-for="m in memberStates" :key="m.id" class="ms-row">
            <div class="avatar avatar-sm" :style="{ background: m.avatarColor }"><span>{{ m.avatarLetter }}</span></div>
            <div class="col flex-1" style="margin-left:6px">
              <div class="row">
                <span class="ms-name">{{ m.nickname }}</span>
                <span v-if="m.isLeader" class="leader-mark">队长</span>
                <span
                  v-for="ct in (m.certs || [])"
                  :key="ct.name"
                  class="cert-mark"
                  :style="{ background: ct.color }"
                >{{ ct.name }}</span>
                <span v-if="m.condKey !== 'normal'" class="cond-tag" :style="{ color: m.condColor, borderColor: m.condColor }">{{ m.condName }}</span>
              </div>
              <span class="small">{{ m.positionName }} · 负重 {{ m.loadKg }}kg · {{ m.updatedLabel }}</span>
              <div v-if="m.aloneText" class="alone-line inline" :class="m.aloneLevel"><span class="iic"><TIcon :name="ticon('alert')" /></span> {{ m.aloneText }}</div>
              <div v-if="m.supply.reported" class="small supply-line inline">
                <span class="iic"><TIcon :name="ticon('droplet')" /></span> {{ m.supply.waterMl }}ml · <span class="iic"><TIcon :name="ticon('candy')" /></span> {{ m.supply.carbG }}g · <span class="iic"><TIcon :name="ticon('salt')" /></span> {{ m.supply.sodiumMg }}mg{{ m.supply.resupplyNote ? ' · ' + m.supply.resupplyNote : '' }}
              </div>
            </div>
            <span class="ms-badge" :class="m.statusKey">{{ m.statusName }}</span>
          </div>
        </div>
      </template>

      <!-- 已结束 -->
      <template v-else>
        <div class="card depart-card">
          <div class="sec-t"><span class="iic"><TIcon :name="ticon('flag')" /></span> 出发已结束</div>
          <div class="small" style="margin-top:4px">
            {{ depart.planName ? '行程：' + depart.planName + ' · ' : '' }}{{ depart.startedAt }} → {{ depart.endedAt }} · 共 {{ depart.elapsedLabel }}
          </div>
          <div v-if="isLeader" class="btn btn-primary btn-block" style="margin-top:10px" @click="openPlanPicker">↻ 再次发起出发</div>
        </div>
      </template>
    </template>

    <!-- ================================================================ -->
    <!-- 队员状态                                                          -->
    <!-- ================================================================ -->
    <template v-if="tab === 'members'">
      <div v-if="members.length === 0" class="ts-empty">该队暂无成员或权限不足</div>

      <!-- 队员实时状态（实用信息卡：状态/落单/身体/补给） -->
      <div class="hud-section">
        <div class="hud-head">
          <div class="hud-t inline"><span class="iic"><TIcon :name="ticon('people')" /></span> 队员实时状态</div>
          <div class="hud-sub">行进状态 · 落单预警 · 身体状况 · 补给摄入（对照引擎目标）</div>
        </div>

        <div v-for="m in memberStates" :key="m.id" class="hud-card" :class="{ self: m.isSelf }">
          <div class="hud-top">
            <div class="avatar" :style="{ background: m.avatarColor }"><span>{{ m.avatarLetter }}</span></div>
            <div class="col flex-1" style="margin-left:7px">
              <div class="row">
                <span class="hud-name">{{ m.nickname }}</span>
                <span v-if="m.isLeader" class="leader-mark">队长</span>
                <span v-if="m.isSelf" class="leader-mark self">我</span>
              </div>
              <span class="small">{{ m.positionName }} · {{ m.statusName }} · {{ m.updatedLabel }}</span>
            </div>
            <span class="ms-badge" :class="m.statusKey">{{ m.statusName }}</span>
          </div>

          <!-- 告警行：落单 / 久未上报 -->
          <div v-if="m.aloneText" class="alert-line" :class="m.aloneLevel"><span class="iic"><TIcon :name="ticon('alert')" /></span> {{ m.aloneText }}</div>

          <!-- 身体状况 -->
          <div class="mc-row">
            <span class="mc-k">身体状况</span>
            <span class="mc-v" :style="{ color: m.condColor }">{{ m.condName }}</span>
          </div>

          <!-- 补给摄入 vs 引擎目标 -->
          <template v-if="m.supply.reported">
            <div class="mc-supply">
              <div class="ms-row2">
                <div class="ms-k inline"><span class="iic"><TIcon :name="ticon('droplet')" /></span> 水</div>
                <div class="ms-bar"><div class="ms-fill water" :style="{ width: m.supply.waterPct + '%' }"></div></div>
                <span class="ms-v">{{ m.supply.waterMl }}/{{ m.supply.waterTargetMl }}ml</span>
              </div>
              <div class="ms-row2">
                <div class="ms-k inline"><span class="iic"><TIcon :name="ticon('candy')" /></span> 碳水</div>
                <div class="ms-bar"><div class="ms-fill carb" :style="{ width: m.supply.carbPct + '%' }"></div></div>
                <span class="ms-v">{{ m.supply.carbG }}/{{ m.supply.carbTargetG }}g</span>
              </div>
              <div class="ms-row2">
                <div class="ms-k inline"><span class="iic"><TIcon :name="ticon('salt')" /></span> 钠</div>
                <div class="ms-bar"><div class="ms-fill sodium" :style="{ width: m.supply.sodiumPct + '%' }"></div></div>
                <span class="ms-v">{{ m.supply.sodiumMg }}/{{ m.supply.sodiumTargetMg }}mg</span>
              </div>
              <div v-if="m.supply.resupplyNote" class="small inline" style="margin-top:3px"><span class="iic"><TIcon :name="ticon('pin')" /></span> {{ m.supply.resupplyNote }}</div>
              <span class="small" style="margin-top:2px">更新于 {{ m.supply.updatedLabel }}</span>
            </div>
          </template>
          <div v-else class="mc-row">
            <span class="mc-k">补给摄入</span>
            <span class="mc-v dim">未上报（消耗补给品或点快捷上报后自动同步）</span>
          </div>

          <div class="hud-meta">
            <div class="inline"><span class="iic"><TIcon :name="ticon('backpack')" /></span> {{ m.loadKg }}kg</div>
            <div v-if="m.inActivity" class="inline"><span class="iic"><TIcon :name="ticon('circle')" /></span> 出发页进行中</div>
          </div>
        </div>
      </div>

      <!-- 详细负重明细 -->
      <div class="hud-section">
        <div class="hud-head"><div class="hud-t inline"><span class="iic"><TIcon :name="ticon('backpack')" /></span> 详细负重明细</div></div>
        <div class="ts-grid">
          <div v-for="m in members" :key="m.id" class="ts-card">
            <div class="row">
              <div class="avatar" :style="{ background: m.avatarColor }"><span>{{ m.avatarLetter || '·' }}</span></div>
              <div class="col flex-1">
                <div>
                  <span class="name">{{ m.nickname }}</span>
                  <span v-if="m.isLeader" class="leader-mark">队长</span>
                </div>
                <span class="role">{{ m.bodyKg }}kg · 装备 {{ m.totalCount }} 项</span>
              </div>
            </div>

            <div class="stats">
              <div class="s-cell" :class="m.packStatus">
                <span class="v">{{ m.totalWeightKg }}kg</span>
                <span>背包负重</span>
              </div>
              <div class="s-cell">
                <span class="v">{{ m.publicCount }}/{{ m.totalCount }}</span>
                <span>公开 / 总数</span>
              </div>
            </div>

            <div class="bar-row">
              <div class="bar-bg">
                <div class="bar-fill" :class="{ warn: m.packStatus === 'warn' || m.packStatus === 'bad' }" :style="{ width: m.packPct + '%' }"></div>
              </div>
              <span class="bar-text">负重占体重 {{ m.packPct }}%（多日 ≤ 20% / 单日 ≤ 10%）</span>
            </div>

            <div v-if="m.sameActivity" style="margin-top:6px;padding:5px 7px;background:rgba(255,90,95,0.10);border-radius:5px">
              <div class="role inline"><span class="iic"><TIcon :name="ticon('circle')" /></span> 正进行 {{ m.actName }} {{ m.actHours }}h</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 身体状况记录 -->
      <div class="card">
        <div class="row-between">
          <div class="sec-t inline"><span class="iic"><TIcon :name="ticon('pulse')" /></span> 身体状况记录</div>
          <span class="small">队内可见</span>
        </div>

        <div v-if="myHealth" class="my-health">
          <div class="row-between">
            <span class="sub-t">我的最近记录</span>
            <span class="small">{{ myHealth.updatedLabel }}</span>
          </div>
          <div class="row" style="margin-top:5px">
            <div class="hs-cell">
              <span class="hs-v" :style="{ color: myHealth.color }">{{ myHealth.score }}</span>
              <span class="hs-l">状态分 / {{ myHealth.level }}</span>
            </div>
            <div class="hs-cell">
              <span class="hs-v">{{ myHealth.sleepH }}<span class="hs-u">h</span></span>
              <span class="hs-l">睡眠</span>
            </div>
            <div class="hs-cell">
              <span class="hs-v">{{ myHealth.rhr }}<span class="hs-u">bpm</span></span>
              <span class="hs-l">静息心率</span>
            </div>
            <div class="hs-cell">
              <span class="hs-v">{{ myHealth.fatigue }}<span class="hs-u">/5</span></span>
              <span class="hs-l">疲劳度</span>
            </div>
          </div>
          <span v-if="myHealth.note" class="small" style="margin-top:4px">备注：{{ myHealth.note }}</span>
        </div>

        <div class="health-form">
          <span class="sub-t" style="margin-bottom:5px;display:block">填报我的状态</span>
          <div class="hf-row">
            <input class="hf-in" type="text" inputmode="decimal" placeholder="体重 kg" v-model="healthForm.weight" />
            <input class="hf-in" type="number" placeholder="静息心率" v-model="healthForm.rhr" />
          </div>
          <div class="hf-row" style="margin-top:6px">
            <input class="hf-in" type="text" inputmode="decimal" placeholder="昨夜睡眠 h" v-model="healthForm.sleepH" />
            <select class="hf-in hf-pick" :value="fatigueIndex" @change="onFatigueChange">
              <option v-for="(f, i) in fatigueOptions" :key="f" :value="i">疲劳度 {{ f }} / 5</option>
            </select>
          </div>
          <input class="hf-in" style="margin-top:6px" placeholder="备注（如：膝盖旧伤、轻微感冒）" maxlength="60" v-model="healthForm.note" />
          <div class="hf-btns">
            <div class="hf-btn ghost" @click="fillHealthFromProfile">带入身体档案</div>
            <div class="hf-btn primary" @click="submitHealth">提交记录</div>
          </div>
        </div>

        <div class="hr" style="margin:10px 0"></div>
        <span class="sub-t" style="display:block;margin-bottom:5px">全队状态分</span>
        <div v-for="h in healthList" :key="h.id" class="hl-row">
          <div class="avatar avatar-sm" :style="{ background: h.avatarColor }"><span>{{ h.avatarLetter }}</span></div>
          <div class="col flex-1" style="margin-left:6px">
            <div class="row">
              <span class="ms-name">{{ h.nickname }}</span>
              <span v-if="h.isLeader" class="leader-mark">队长</span>
            </div>
            <span class="small">{{ h.recorded ? ('睡眠' + h.sleepH + 'h · 静息' + h.rhr + 'bpm · 疲劳' + h.fatigue + '/5 · ' + h.updatedLabel) : '尚未填报' }}</span>
          </div>
          <span class="hs-pill" :class="{ none: !h.recorded }" :style="{ color: h.color }">{{ h.recorded ? h.score : '—' }}</span>
        </div>
      </div>
    </template>

    <!-- ================================================================ -->
    <!-- 装备钦点 + 装备搜索                                                -->
    <!-- ================================================================ -->
    <template v-if="tab === 'search'">
      <!-- 钦点清单 -->
      <div class="card">
        <div class="row-between">
          <div class="sec-t inline"><span class="iic"><TIcon :name="ticon('target')" /></span> 公共装备钦点</div>
          <span class="small">队长分配</span>
        </div>

        <div v-if="gearList.length === 0" class="small" style="margin-top:5px">
          还没有钦点公共装备。把帐篷、炉头、急救包等分给具体队员，负重自动计入其背包。
        </div>
        <div v-for="g in gearList" :key="g.key" class="ga-row">
          <div class="col flex-1">
            <span class="ga-name">{{ g.name }} <span class="ga-qty">×{{ g.qty }}</span></span>
            <span class="small">背负：{{ g.ownerName }}{{ g.isMe ? '（我）' : '' }}{{ g.weightG > 0 ? ' · ' + g.weightG + 'g' : '' }}</span>
          </div>
          <div v-if="isLeader" class="ga-del" @click="removeAssign(g.key)">取消</div>
        </div>

        <template v-if="isLeader">
          <div class="hr" style="margin:9px 0"></div>
          <span class="sub-t" style="display:block;margin-bottom:5px">新增钦点</span>
          <input class="ts-in" placeholder="装备名（如：帐篷 / 炉头 / 急救包）" v-model="assignForm.name" />
          <div class="hf-row" style="margin-top:6px">
            <input class="hf-in" type="number" placeholder="单件重量 g" v-model="assignForm.weightG" />
            <input class="hf-in" type="number" placeholder="数量" v-model="assignForm.qty" />
          </div>
          <select class="hf-in hf-pick" style="margin-top:6px" v-model.number="memberIndex">
            <option v-for="(m, i) in memberOptions" :key="m.id" :value="i">背负人：{{ m.name }}</option>
          </select>
          <div class="btn btn-primary btn-block" style="margin-top:8px" @click="submitAssign">＋ 钦点给该队员</div>
        </template>
      </div>

      <div class="ts-search">
        <span class="icon"><TIcon :name="ticon('search')" /></span>
        <input type="text" placeholder="如：登山杖 / 头灯 / GPS" v-model="keyword" @input="onKeywordInput" />
        <span v-if="keyword" class="icon" @click="clearKeyword">✕</span>
      </div>

      <div v-if="keyword && searchHits.length === 0" class="ts-empty">
        <div>没人在本队公开过「{{ keyword }}」</div>
        <div class="role" style="margin-top:4px">提示：队员需在装备库把自己拥有的装备标记为「公开」才能被搜到</div>
      </div>

      <div v-if="searchHits.length" class="ts-result-list">
        <div v-for="h in searchHits" :key="h.userId" class="ts-hit">
          <div class="top">
            <div class="holder-avatar" :style="{ background: h.avatarColor }"><span>{{ h.avatarLetter }}</span></div>
            <div class="col flex-1">
              <div class="row">
                <span class="holder-nm">{{ h.nickname }}</span>
                <span v-if="h.isMe" class="holder-mark">我自己</span>
                <span v-else-if="h.isLeader" class="holder-mark">队长</span>
              </div>
            </div>
          </div>
          <div class="item-list">
            <div v-for="(g, gi) in h.items" :key="gi" class="item-chip">
              {{ g.name }}<span v-if="g.brand" class="meta">· {{ g.brand }}</span><span v-if="g.weightG" class="meta">· {{ g.weightG }}g</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="!keyword" class="ts-empty">
        <div><span class="iic"><TIcon :name="ticon('search')" /></span> 在公开装备中按名检索谁有什么（装备钦点依据）</div>
        <div class="role" style="margin-top:4px">例：登山杖 / 头灯 / GPS / 急救包 / 羽绒睡袋</div>
        <div class="role">公开装备共 {{ totalPublicItems }} 件</div>
      </div>
    </template>

    <div class="foot-blank"></div>

    <!-- 队长发起出发：行程选择弹层 -->
    <Teleport to="body">
      <div v-if="planPickerShow" class="mask" @click="closePlanPicker">
        <div class="sheet" @click.stop>
          <div class="sec-t" style="margin-bottom:8px">选择共享行程</div>
          <div
            v-for="(lb, i) in planLabels"
            :key="i"
            class="plan-pick"
            :class="{ on: planIndex === i }"
            @click="onPickPlan(i)"
          >{{ lb }}</div>
          <div class="btn btn-primary btn-block" style="margin-top:12px" @click="confirmStartDeparture">下一步</div>
          <div class="btn btn-ghost btn-block" style="margin-top:6px" @click="closePlanPicker">取消</div>
        </div>
      </div>
    </Teleport>

    <!-- 个人行程转小队行程：行程选择弹层 -->
    <Teleport to="body">
      <div v-if="convertPickerShow" class="mask" @click="closeConvertPicker">
        <div class="sheet" @click.stop>
          <div class="sec-t" style="margin-bottom:8px">选择要转换的个人行程</div>
          <select class="picker-box" v-model.number="personalIndex">
            <option v-for="(lb, i) in personalLabels" :key="i" :value="i">{{ lb }}</option>
          </select>
          <div class="small" style="margin-top:6px;line-height:1.6;color:var(--txt-3)">转换后保留分段/评级/GPX/环境等所有量化字段，并标记为小队专属行程</div>
          <div class="btn btn-primary btn-block" style="margin-top:10px" @click="confirmConvertToTeamPlan">转换</div>
          <div class="btn btn-ghost btn-block" style="margin-top:6px" @click="closeConvertPicker">取消</div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * pages/team-state —— 微信版「小队量化管理」页 1:1 迁移
 * ------------------------------------------------------------------
 * 三栏：小队出发（发起/上报位置状态/身体状况/快捷补给/全员状态）
 *       队员状态（实时 HUD + 落单预警 + 补给 vs 引擎目标 + 详细负重 + 身体状况记录）
 *       装备钦点（队长分配公共装备 + 按名检索队内公开装备）
 *
 * 计算全部交给与微信版逐字节一致的 utils：biz.js（小队出发/状况/补给/身体状况/钦点）、
 * plan.js（行程与评级）、expedition.js（补给目标实时计算）、body.js（身体档案）。
 * 本页只负责渲染与事件转发，口径与微信版完全一致。
 */
import { ref, reactive, watch, onMounted, onBeforeUnmount } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { ticon } from '../utils/ticon.js'
import { addRecord } from '../store/green.js'
import { creds } from '../store/creds.js'
import { TITLES } from '../data/certs.js'
import {
  biz as bizMod, dao as daoMod, plan as planMod,
  util as utilMod, body as BODY, expedition as E, call,
} from '../bridge.js'

const route = useRoute()
const back = () => safeBack('/team-v3')

/* ---------- wx 兼容层薄封装（与微信版同名 API，行为一致） ---------- */
const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }
const vib = () => { try { window.wx.vibrateShort({ type: 'light' }) } catch (e) {} }

/* ---------- 位置常量（常量绝不能过 call()，必须显式判类型兜底） ---------- */
const DEFAULT_POSITIONS = [
  { key: 'front', name: '队首' },
  { key: 'middle', name: '中段' },
  { key: 'rear', name: '队尾' },
]
const positions = (Array.isArray(bizMod.POSITIONS) && bizMod.POSITIONS.length)
  ? bizMod.POSITIONS
  : DEFAULT_POSITIONS

/* ---------- utils 包装 ---------- */
const currentUser = () => call(() => bizMod.currentUser(), null)
const findTeam = () => (teamId.value ? call(() => daoMod.daoTeam.findById(teamId.value), null) : null)
const findUser = (uid) => call(() => daoMod.daoUser.findById(uid), null) || {}
const gearOf = (uid) => { const r = call(() => daoMod.daoGearItem.listByOwner(uid), []); return Array.isArray(r) ? r : [] }
const publicInTeam = (ids) => { const r = call(() => daoMod.daoGearItem.listPublicInTeam(ids), []); return Array.isArray(r) ? r : [] }
const planGetSafe = (id) => (id ? call(() => planMod.planGet(id), null) : null)
const planListSafe = (uid, filter) => { const r = call(() => planMod.planList(uid, filter), []); return Array.isArray(r) ? r : [] }
const activityIconOf = (k) => call(() => planMod.activityIcon(k), 'boot')
const avatarColor = (uid) => call(() => utilMod.avatarColor(uid || ''), 'var(--card-2)')
const dirName = (k) => call(() => bizMod.positionName(k), '中段')
const stateName = (k) => call(() => bizMod.memberStatusName(k), '跟随中')
const condName = (k) => call(() => bizMod.conditionName(k), '正常')
const condColor = (k) => call(() => bizMod.conditionColor(k), '#FF6B00')

/* ---------- 状态 ---------- */
const teamId = ref('')
const teamName = ref('')
const tab = ref('depart')

const keyword = ref('')
const members = ref([])
const searchHits = ref([])
const totalPublicItems = ref(0)

/* 小队出发 */
const isLeader = ref(false)
const depart = ref(null)
const myState = ref({ position: 'middle', status: 'following' })
const positionIndex = ref(1)
const myStateView = ref({ positionName: '中段', statusName: '跟随中', updatedLabel: '' })
const memberStates = ref([])
const sharedPlan = ref(null)
const myCondition = ref('normal')
const conditions = ref([])

/* 队长：发起出发的行程选择 */
const planPickerShow = ref(false)
const leaderPlans = ref([])
const planLabels = ref([])
const planIndex = ref(0)

/* 队长：个人行程转小队行程 */
const convertPickerShow = ref(false)
const personalPlans = ref([])
const personalLabels = ref([])
const personalIndex = ref(0)

/* 身体状况记录 */
const healthForm = reactive({ weight: '', rhr: '', sleepH: '', fatigue: 3, note: '' })
const fatigueOptions = [1, 2, 3, 4, 5]
const fatigueIndex = ref(2)
const myHealth = ref(null)
const healthList = ref([])

/* 装备钦点 */
const gearList = ref([])
const memberOptions = ref([])
const memberIndex = ref(0)
const assignForm = reactive({ name: '', weightG: '', qty: 1 })

/* ---------- 工具 ---------- */
function relativeTime(iso) {
  const ms = Date.now() - new Date(iso).getTime()
  if (isNaN(ms) || ms < 0) return '刚刚'
  const m = Math.floor(ms / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return m + ' 分钟前'
  const h = Math.floor(m / 60)
  if (h < 24) return h + ' 小时前'
  return Math.floor(h / 24) + ' 天前'
}

/** 补给目标：用远征引擎按「该队员负重 + 共享行程环境 + 出发时长」实时计算 */
function supplyTargets(uid, team, planRaw, gearTotalG) {
  const empty = { waterMl: 0, carbG: 0, sodiumMg: 0 }
  if (!team.depart || !team.depart.startedAt) return empty
  planRaw = planRaw || {}
  const env = planRaw.env || {}
  const me = currentUser()
  let bodyW = 65
  if (me && me.id === uid) {
    const bp = call(() => BODY.loadProfile(), null)
    if (bp && Number(bp.weight) > 30) bodyW = Number(bp.weight)
  }
  const live = call(() => E.liveStatus({
    session: {
      startedAt: team.depart.startedAt,
      planHours: planRaw.planHours || 4,
      activityType: planRaw.activityType || 'hike_day',
      bodyWeightKg: bodyW,
      packKg: Math.round(gearTotalG / 100) / 10,
      terrainKey: (planRaw.segments && planRaw.segments[0] && planRaw.segments[0].terrain) || 'dirt',
    },
    weather: {
      tempC: env.tempC, humidity: env.humidity, windKph: env.windKph,
      precipMm: env.precipMm,
      altitudeM: env.altitudeM || (planRaw.meta && planRaw.meta.maxAltitude) || 0,
      thunderstorm: !!env.thunderstorm,
    },
    profile: {},
  }), null)
  if (!live) return empty
  return {
    waterMl: live.fluid ? live.fluid.totalMl : 0,
    carbG: live.fuel ? live.fuel.carbTotal : 0,
    sodiumMg: live.fuel ? live.fuel.sodiumTotal : 0,
  }
}

/** 队员状态卡（负重 / 装备 / 活动） */
function buildMembers(team) {
  const me = currentUser()
  return (team.members || []).map(function (mid) {
    const p = findUser(mid)
    const myGear = gearOf(mid)
    const totalWeightG = myGear.reduce(function (s, g) { return s + (Number(g.weightG) || 0) }, 0)
    const isPublic = myGear.filter(function (g) { return g.isPublic })
    /* 体重：本人取身体档案实测值，他人用 70kg 基准（不做信息泄露） */
    let bodyW = 70
    if (me && mid === me.id) {
      const bp = call(() => BODY.loadProfile(), null)
      if (bp && Number(bp.weight) > 30) bodyW = Number(bp.weight)
    }
    const packPct = bodyW > 0 ? Math.round(totalWeightG / 1000 / bodyW * 100) : 0
    const act = call(() => window.wx.getStorageSync('activity_session'), null) || {}
    const sameActivity = !!(act && act.userId === mid)
    const nick = (p.nickname || p.username) || ('队员' + String(mid || '').slice(-3))
    return {
      id: mid,
      nickname: nick,
      avatarLetter: nick.charAt(0),
      avatarColor: avatarColor(mid),
      isLeader: mid === team.leaderId,
      bodyKg: bodyW,
      totalWeightKg: (totalWeightG / 1000).toFixed(2),
      packPct: packPct,
      packStatus: packPct > 25 ? 'bad' : (packPct > 18 ? 'warn' : 'ok'),
      publicCount: isPublic.length,
      totalCount: myGear.length,
      sameActivity: sameActivity,
      actName: sameActivity ? (act.name || '') : '',
      actHours: sameActivity ? Math.round(((Date.now() - new Date(act.startedAt).getTime()) / 3600000) * 10) / 10 : 0,
    }
  })
}

/** 装备按名搜索 */
function searchGear(kw) {
  if (!kw) return []
  const team = findTeam()
  if (!team) return []
  const lower = String(kw).toLowerCase()
  const matches = publicInTeam(team.members || []).filter(function (g) {
    return String(g.name || '').toLowerCase().indexOf(lower) >= 0 ||
           String(g.brand || '').toLowerCase().indexOf(lower) >= 0
  })
  const byUser = {}
  matches.forEach(function (g) {
    if (!byUser[g.ownerId]) byUser[g.ownerId] = []
    byUser[g.ownerId].push(g)
  })
  const me = currentUser()
  return Object.keys(byUser).map(function (uid) {
    const p = findUser(uid)
    const nick = (p.nickname || p.username) || ('队员' + String(uid || '').slice(-3))
    return {
      userId: uid,
      nickname: nick,
      avatarLetter: nick.charAt(0),
      avatarColor: avatarColor(uid),
      isLeader: uid === team.leaderId,
      isMe: !!(me && uid === me.id),
      items: byUser[uid].map(function (g) { return { name: g.name, brand: g.brand || '', weightG: g.weightG || 0 } }),
    }
  })
}

/* ---------- 主刷新（对应微信版 refresh） ---------- */
function refresh() {
  const me = currentUser()
  const team = findTeam()
  if (!team || !me) return
  const myId = me.id
  const leader = team.leaderId === myId

  /* 共享行程 */
  let shared = null
  if (team.planId) {
    const p = planGetSafe(team.planId)
    if (p) {
      const r = p.rating || {}
      shared = {
        id: p.id,
        name: p.name,
        route: p.route || '',
        icon: activityIconOf(p.activityType),
        distanceKm: p.distanceKm || 0,
        ascentM: p.ascentM || 0,
        planHours: p.planHours || 0,
        ratingEn: r.levelEn || '',
        ratingColor: r.levelColor || '#3FC970',
      }
    }
  }

  /* 出发状态 */
  let dep = null
  if (team.depart) {
    const active = !team.depart.endedAt
    const startedMs = new Date(team.depart.startedAt).getTime()
    const endMs = team.depart.endedAt ? new Date(team.depart.endedAt).getTime() : Date.now()
    const mins = Math.max(0, Math.round((endMs - startedMs) / 60000))
    dep = {
      active: active,
      planName: team.depart.planName || '',
      startedAt: String(team.depart.startedAt || '').slice(5, 16).replace('T', ' '),
      endedAt: team.depart.endedAt ? String(team.depart.endedAt).slice(5, 16).replace('T', ' ') : '',
      elapsedLabel: mins >= 60 ? Math.floor(mins / 60) + 'h' + (mins % 60) + 'm' : mins + 'm',
    }
  }

  /* 我的出发状态 */
  const states = team.memberStates || {}
  const my = states[myId] || { position: 'middle', status: 'following' }
  let posIdx = 0
  for (let i = 0; i < positions.length; i++) if (positions[i].key === my.position) posIdx = i

  /* 我的已核验资质（本机可读；队里其他人需对方授权公示后才能读到） */
  const myCerts = (creds.myCerts || [])
    .filter(function (c) { return c.status === 'verified' })
    .map(function (c) { return { name: TITLES[c.titleId] ? TITLES[c.titleId].short : c.name, color: TITLES[c.titleId] ? TITLES[c.titleId].color : '#1F8A4D' } })

  /* 全员出发状态 */
  const planRaw = team.planId ? planGetSafe(team.planId) : null
  const departActive = !!(team.depart && !team.depart.endedAt)
  const ms = (team.members || []).map(function (uid) {
    const st = states[uid] || {}
    const p = findUser(uid)
    const act = call(() => window.wx.getStorageSync('activity_session'), null) || {}
    const sameActivity = !!(act && act.userId === uid)
    const myGear = gearOf(uid)
    const totalG = myGear.reduce(function (s, g) { return s + (Number(g.weightG) || 0) }, 0)
    const statusKey = st.status || (departActive ? 'following' : 'finished')

    /* 落单 / 久未上报判定（出发中才有意义） */
    const updatedMs = st.updatedAt ? new Date(st.updatedAt).getTime() : 0
    const silentMin = updatedMs ? Math.floor((Date.now() - updatedMs) / 60000) : 9999
    let aloneText = ''
    let aloneLevel = ''
    if (departActive && statusKey !== 'finished') {
      if (statusKey === 'paused') {
        aloneText = '已暂停，留意是否脱队'; aloneLevel = 'warn'
      } else if (st.position === 'rear' && silentMin >= 30) {
        aloneText = '队尾且 ' + silentMin + ' 分钟未上报，可能落单'; aloneLevel = 'danger'
      } else if (silentMin >= 45) {
        aloneText = silentMin + ' 分钟未上报状态'; aloneLevel = 'warn'
      }
    }

    /* 身体状况自报 */
    const condKey = st.condition || 'normal'

    /* 补给摄入 vs 远征引擎目标 */
    const targets = supplyTargets(uid, team, planRaw, totalG)
    const sp = st.supply || null
    const supply = {
      reported: !!sp,
      waterMl: sp ? sp.waterMl : 0,
      waterTargetMl: targets.waterMl,
      waterPct: targets.waterMl > 0 && sp ? Math.min(100, Math.round(sp.waterMl / targets.waterMl * 100)) : 0,
      carbG: sp ? sp.carbG : 0,
      carbTargetG: targets.carbG,
      carbPct: targets.carbG > 0 && sp ? Math.min(100, Math.round(sp.carbG / targets.carbG * 100)) : 0,
      sodiumMg: sp ? sp.sodiumMg : 0,
      sodiumTargetMg: targets.sodiumMg,
      sodiumPct: targets.sodiumMg > 0 && sp ? Math.min(100, Math.round(sp.sodiumMg / targets.sodiumMg * 100)) : 0,
      resupplyNote: sp ? (sp.resupplyNote || '') : '',
      updatedLabel: sp && sp.updatedAt ? relativeTime(sp.updatedAt) : '',
    }

    const nick = (p.nickname || p.username) || ('队员' + String(uid || '').slice(-3))
    return {
      id: uid,
      nickname: nick,
      avatarLetter: nick.charAt(0),
      avatarColor: avatarColor(uid),
      isLeader: uid === team.leaderId,
      isSelf: uid === myId,
      positionName: dirName(st.position || 'middle'),
      statusKey: statusKey,
      statusName: stateName(statusKey),
      updatedLabel: st.updatedAt ? relativeTime(st.updatedAt) : '未上报',
      loadKg: (totalG / 1000).toFixed(1),
      inActivity: sameActivity,
      condKey: condKey,
      condName: condName(condKey),
      condColor: condColor(condKey),
      aloneText: aloneText,
      aloneLevel: aloneLevel,
      supply: supply,
      /* 资质公示：队里谁持证一眼可见。本机只能读到自己的资质，
         别人的需要对方授权公示（真实链路走队伍档案，这里是本机降级）。 */
      certs: uid === myId ? myCerts : [],
    }
  })

  /* 队长的可共享行程（已整备） */
  let lPlans = []
  let lLabels = []
  if (leader) {
    lPlans = planListSafe(myId, { status: 'ready' })
    lLabels = ['（仅队伍信息，不关联行程）'].concat(lPlans.map(function (p) {
      return p.name + '（' + (p.distanceKm || 0) + 'km）'
    }))
  }

  /* 队长的个人行程（转小队行程用，排除已是 teamOnly 的） */
  let pPlans = []
  let pLabels = []
  if (leader) {
    pPlans = planListSafe(myId).filter(function (p) { return !p.teamOnly }).slice(0, 30)
    pLabels = pPlans.map(function (p) {
      return p.name + ' · ' + (p.distanceKm || 0) + 'km · ' + ((p.rating && p.rating.levelEn) || '')
    })
  }

  /* 身体状况记录 */
  const healthLog = team.healthLog || {}
  let mh = null
  if (healthLog[myId]) {
    const e = healthLog[myId]
    const s = call(() => bizMod.healthScore(e), null)
    mh = {
      weight: e.weight || 0,
      rhr: e.rhr || 0,
      sleepH: e.sleepH || 0,
      fatigue: e.fatigue || 3,
      note: e.note || '',
      updatedLabel: relativeTime(e.updatedAt),
      score: s ? s.score : 0,
      level: s ? s.level : '',
      color: s ? s.color : '#9097A6',
    }
  }
  const hList = (team.members || []).map(function (uid) {
    const e = healthLog[uid]
    const p = findUser(uid)
    const s = e ? call(() => bizMod.healthScore(e), null) : null
    const nick = (p.nickname || p.username) || ('队员' + String(uid || '').slice(-3))
    return {
      id: uid,
      nickname: nick,
      avatarLetter: nick.charAt(0),
      avatarColor: avatarColor(uid),
      isLeader: uid === team.leaderId,
      recorded: !!e,
      weight: e ? (e.weight || 0) : 0,
      rhr: e ? (e.rhr || 0) : 0,
      sleepH: e ? (e.sleepH || 0) : 0,
      fatigue: e ? (e.fatigue || 3) : 0,
      note: e ? (e.note || '') : '',
      score: s ? s.score : 0,
      level: s ? s.level : '未填写',
      color: s ? s.color : '#5C6270',
      updatedLabel: e ? relativeTime(e.updatedAt) : '',
    }
  })

  /* 装备钦点 */
  const gList = call(() => bizMod.teamGearList(team.id), [])
  const mOptions = (team.members || []).map(function (uid) {
    const p = findUser(uid)
    return { id: uid, name: (p.nickname || p.username) || ('队员' + String(uid || '').slice(-3)) }
  })

  /* 我的身体状况自报选项（按运动类型：骑行追加车辆/机械） */
  const actType = (planRaw && planRaw.activityType) || team.activityType || ''
  const condOptions = call(() => bizMod.conditionsForActivity(actType), [])

  /* --- 落值 --- */
  isLeader.value = leader
  depart.value = dep
  myState.value = my
  positionIndex.value = posIdx
  myStateView.value = {
    positionName: dirName(my.position),
    statusName: stateName(my.status),
    updatedLabel: my.updatedAt ? relativeTime(my.updatedAt) : '未上报',
  }
  memberStates.value = ms
  members.value = buildMembers(team)
  sharedPlan.value = shared
  leaderPlans.value = lPlans
  planLabels.value = lLabels
  personalPlans.value = pPlans
  personalLabels.value = pLabels
  myHealth.value = mh
  healthList.value = hList
  gearList.value = Array.isArray(gList) ? gList : []
  memberOptions.value = mOptions
  if (memberIndex.value >= mOptions.length) memberIndex.value = 0
  myCondition.value = my.condition || 'normal'
  conditions.value = Array.isArray(condOptions) ? condOptions : []
  totalPublicItems.value = publicInTeam(team.members || []).length
  if (keyword.value) searchHits.value = searchGear(keyword.value)
}

/* ---------- 30s 心跳：仅刷新出发时长 / 落单判定 ---------- */
let tick = null
function refreshDepartOnly() {
  if (depart.value && depart.value.active) refresh()
}
function startTick() {
  stopTick()
  tick = setInterval(refreshDepartOnly, 30000)
}
function stopTick() {
  if (tick) { clearInterval(tick); tick = null }
}

/* ---------- 事件 ---------- */
function switchTab(k) { tab.value = k }
function onKeywordInput() { searchHits.value = searchGear(keyword.value) }
function clearKeyword() { keyword.value = ''; searchHits.value = [] }

/* 我的出发状态上报 */
function onPositionChange(e) {
  const idx = Number(e.target.value) || 0
  const pos = positions[idx]
  if (!pos) return
  positionIndex.value = idx
  const r = call(() => bizMod.setMyTeamState(teamId.value, { position: pos.key }), null)
  wxToast((r && r.msg) || '已更新')
  refresh()
}
function setMyStatus(key) {
  const r = call(() => bizMod.setMyTeamState(teamId.value, { status: key }), null)
  wxToast((r && r.msg) || '已更新')
  refresh()
}

/* 我的身体状况自报 */
function setCondition(key) {
  if (!key) return
  vib()
  const r = call(() => bizMod.setMyCondition(teamId.value, key), null)
  wxToast((r && r.msg) || '已更新')
  refresh()
}

/* 快捷补给上报（增量累加，全队可见） */
function quickSupply(kind) {
  const team = findTeam()
  if (!team) return
  const me = currentUser()
  if (!me) return
  const cur = ((team.memberStates || {})[me.id] || {}).supply || { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 }
  const next = { kcal: cur.kcal, carbG: cur.carbG, waterMl: cur.waterMl, sodiumMg: cur.sodiumMg }
  let label = ''
  if (kind === 'water') { next.waterMl += 250; label = '+250ml 水' }
  else if (kind === 'carb') { next.carbG += 30; next.kcal += 120; label = '+30g 碳水' }
  else if (kind === 'sodium') { next.sodiumMg += 200; label = '+200mg 钠' }
  else if (kind === 'resupply') {
    next.resupplyNote = '已在途中补给点补充 ' + new Date().toTimeString().slice(0, 5)
    label = '已记录补给补充'
  } else return
  vib()
  const r = call(() => bizMod.reportMySupply(teamId.value, next), null)
  wxToast(r && r.ok ? label : ((r && r.msg) || '上报失败'))
  refresh()
}

/* 队长：发起 / 结束小队出发 */
function openPlanPicker() {
  if (!isLeader.value) return
  planPickerShow.value = true
}
function closePlanPicker() { planPickerShow.value = false }
function onPickPlan(i) { vib(); planIndex.value = i }
function confirmStartDeparture() {
  const idx = planIndex.value
  const planId = idx > 0 && leaderPlans.value[idx - 1] ? leaderPlans.value[idx - 1].id : null
  planPickerShow.value = false
  wxModal({
    title: '发起小队出发',
    content: '全队将自动进入「跟随中」，队员可自行暂停或标记完成。确定出发？',
    confirmText: '出发',
    confirmColor: '#3FC970',
    success: function (r) {
      if (!r || !r.confirm) return
      const res = call(() => bizMod.startTeamDeparture(teamId.value, planId), null)
      wxToast((res && res.msg) || '已出发')
      refresh()
    },
  })
}
function confirmEndDeparture() {
  wxModal({
    title: '结束小队出发',
    content: '结束后全员状态落账，小队标记完成。确定结束？',
    confirmText: '结束',
    confirmColor: '#FF5A5F',
    success: function (r) {
      if (!r || !r.confirm) return
      const res = call(() => bizMod.endTeamDeparture(teamId.value), null)
      wxToast((res && res.msg) || '已结束')
      /* 结束即入碳账：这条线走完，替代自驾少排的那部分现在可以记账了。
         key 去重 —— 同一场出发重复结束不会重复刷分。 */
      const sp = sharedPlan.value
      if (sp && sp.distanceKm) {
        const r = addRecord({
          key: 'depart:' + teamId.value,
          planName: sp.name || '户外出行',
          km: sp.distanceKm,
          ascentM: sp.ascentM || 0,
          days: Math.max(1, Math.round((sp.planHours || 8) / 8)),
        })
        if (r) {
          wxToast(`减碳 −${r.record.co2}kg · 绿叶值 +${r.record.points}`)
          if (r.newCerts && r.newCerts.length) {
            setTimeout(function () {
              wxToast(`解锁证书「${r.newCerts[0].name}」· 可在我的碳足迹查看`)
            }, 1800)
          }
        }
      }
      refresh()
    },
  })
}

/* 个人行程转小队行程（队长专属） */
function openConvertPicker() {
  if (!isLeader.value) return
  if (!personalPlans.value.length) { wxToast('还没有可转换的个人行程'); return }
  convertPickerShow.value = true
  personalIndex.value = 0
}
function closeConvertPicker() { convertPickerShow.value = false }
function confirmConvertToTeamPlan() {
  const src = personalPlans.value[personalIndex.value]
  if (!src) return
  convertPickerShow.value = false
  wxModal({
    title: '转为小队行程',
    content: '将「' + src.name + '」复制为小队专属行程，所有量化字段（分段/评级/GPX/环境）一并保留。确定转换？',
    confirmText: '转换',
    confirmColor: '#3FC970',
    success: function (r) {
      if (!r || !r.confirm) return
      const res = call(() => planMod.planToTeamPlan(src.id, teamId.value), null)
      if (res && res.ok) { wxOk(res.msg || '已转为小队行程'); refresh() }
      else wxToast((res && res.msg) || '转换失败')
    },
  })
}

/* 身体状况记录 */
function onFatigueChange(e) {
  const idx = Number(e.target.value) || 0
  fatigueIndex.value = idx
  healthForm.fatigue = idx + 1
}
function submitHealth() {
  const r = call(() => bizMod.recordHealth(teamId.value, {
    weight: healthForm.weight, rhr: healthForm.rhr, sleepH: healthForm.sleepH,
    fatigue: healthForm.fatigue, note: healthForm.note,
  }), null)
  if (!r || !r.ok) { wxToast((r && r.msg) || '记录失败'); return }
  wxOk('身体状况已记录')
  refresh()
}
function fillHealthFromProfile() {
  const bp = call(() => BODY.loadProfile(), null)
  if (!bp) { wxToast('还没填身体档案'); return }
  healthForm.weight = bp.weight || ''
  healthForm.rhr = bp.rhr || ''
  wxToast('已带入身体档案')
}

/* 装备钦点 */
function submitAssign() {
  const f = assignForm
  if (!f.name || !String(f.name).trim()) { wxToast('请填公共装备名'); return }
  const m = memberOptions.value[memberIndex.value]
  const r = call(() => bizMod.assignTeamGear(teamId.value, String(f.name).trim(), m ? m.id : null, f.weightG, f.qty), null)
  if (!r || !r.ok) { wxToast((r && r.msg) || '钦点失败'); return }
  wxOk('已钦点给 ' + (m ? m.name : ''))
  assignForm.name = ''
  assignForm.weightG = ''
  assignForm.qty = 1
  refresh()
}
function removeAssign(key) {
  wxModal({
    title: '取消钦点',
    content: '确定取消「' + key + '」的分工？',
    confirmColor: '#FF5A5F',
    success: function (res) {
      if (!res || !res.confirm) return
      const r = call(() => bizMod.assignTeamGear(teamId.value, key, '__remove'), null)
      wxToast((r && r.msg) || '已取消')
      refresh()
    },
  })
}

/* ---------- 生命周期 ---------- */
function init() {
  teamId.value = String(route.query.teamId || route.query.id || '')
  teamName.value = decodeURIComponent(String(route.query.name || ''))
  refresh()
  startTick()
}
onMounted(init)
onBeforeUnmount(stopTick)
/* 同一路由只变 query（连着看两支队伍）时组件会被复用，onMounted 不会再跑。 */
watch(() => [route.query.teamId, route.query.id, route.query.name], init)
</script>

<style scoped>
.ts-page { padding-bottom: 6px; }

/* ---------- Header ---------- */
.ts-hero {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 14px; margin-bottom: 10px;
  background: var(--card); border-radius: 14px; box-shadow: var(--card-shadow);
}
.ts-hero .emoji { font-size: 30px; line-height: 1; }
.ts-hero .h { font-size: 17px; font-weight: 700; color: var(--txt-1); }
.ts-hero .s { font-size: 12px; color: var(--txt-3); margin-top: 3px; }

/* ---------- Tabs ---------- */
.ts-tabs {
  display: flex; gap: 6px; padding: 5px; margin-bottom: 10px;
  background: var(--card); border-radius: 12px; box-shadow: var(--card-shadow);
}
.ts-tabs .tab {
  flex: 1; text-align: center; padding: 9px 0; border-radius: 9px;
  font-size: 13.5px; color: var(--txt-2); transition: all .18s;
}
.ts-tabs .tab.on { background: var(--accent); color: var(--accent-ink); font-weight: 600; }

/* ---------- 通用小件 ---------- */
.inline { display: inline-flex; align-items: center; gap: 4px; }
.iic { font-size: 13px; line-height: 1; }
.sec-t { font-size: 14px; font-weight: 700; color: var(--txt-1); }
.sec-t.inline { display: inline-flex; align-items: center; gap: 4px; }
.sub-t { font-size: 12.5px; font-weight: 600; color: var(--txt-1); }
.small { font-size: 11.5px; color: var(--txt-3); line-height: 1.5; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.convert-card { border-left: 3px solid var(--accent); }

/* ---------- 共享行程 ---------- */
.plan-ic { font-size: 18px; }
.plan-nm { font-size: 14px; font-weight: 600; color: var(--txt-1); }
.plan-badge { font-size: 12px; font-weight: 700; letter-spacing: .3px; }

/* ---------- 出发卡 ---------- */
.depart-card.on { border-left: 3px solid var(--accent); }
.elapsed { font-size: 15px; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }

.my-state-row { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.pos-chip {
  flex: 1; appearance: none; -webkit-appearance: none;
  padding: 9px 10px; border-radius: 10px; font-size: 13px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
}
.state-chip {
  padding: 9px 12px; border-radius: 10px; font-size: 12.5px;
  background: var(--accent-soft); color: var(--accent); font-weight: 600;
}
.state-btns { display: flex; gap: 8px; margin-top: 8px; }
.sbtn {
  flex: 1; text-align: center; padding: 9px 0; border-radius: 10px; font-size: 13px;
  background: var(--card-2); color: var(--txt-2); border: 1px solid var(--line);
}
.sbtn.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }
.sbtn.on.pause { background: var(--warn); }
.sbtn.on.done { background: var(--info); }

.cond-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.cond-chip {
  padding: 6px 11px; border-radius: 999px; font-size: 12px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-2);
}
.cond-chip.on { background: var(--card); font-weight: 600; }

.quick-btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.qbtn {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 8px 11px; border-radius: 10px; font-size: 12.5px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
}
.qbtn.resupply { border-color: var(--accent); color: var(--accent); }

/* ---------- 按钮 ---------- */
.btn-block { width: 100%; text-align: center; }
.btn-ghost {
  background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line);
}
.btn-danger { background: var(--danger); color: var(--danger-ink); }

/* ---------- 头像 ---------- */
.avatar {
  width: 34px; height: 34px; border-radius: 50%; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700; color: #fff;
}
.avatar-sm { width: 28px; height: 28px; font-size: 12px; }

/* ---------- 成员行 ---------- */
.ms-row {
  display: flex; align-items: center; gap: 6px;
  padding: 10px 0; border-bottom: 1px solid var(--line);
}
.ms-row:last-child { border-bottom: 0; }
.ms-name { font-size: 13.5px; font-weight: 600; color: var(--txt-1); margin-right: 5px; }
.leader-mark {
  font-size: 10px; padding: 1px 5px; border-radius: 4px; margin-right: 4px;
  background: var(--accent-soft); color: var(--accent);
}
.leader-mark.self { background: var(--info); color: #fff; }
/* 资质徽章：持证的人在队伍里一眼认得出 */
.cert-mark {
  font-size: 10px; padding: 1px 5px; border-radius: 4px; margin-right: 4px;
  color: #fff; font-weight: 700;
}
.cond-tag { font-size: 10px; padding: 1px 5px; border-radius: 4px; border: 1px solid; }
.ms-badge { font-size: 11px; padding: 3px 8px; border-radius: 999px; flex: 0 0 auto; }
.ms-badge.following { background: var(--accent-soft); color: var(--accent); }
.ms-badge.paused { background: rgba(240,160,32,.16); color: var(--warn); }
.ms-badge.finished { background: var(--card-2); color: var(--txt-3); }
.alone-line { font-size: 11.5px; margin-top: 3px; }
.alone-line.warn { color: var(--warn); }
.alone-line.danger { color: var(--danger); }
.supply-line { margin-top: 3px; color: var(--txt-2); }

/* ---------- 队员实时 HUD ---------- */
.hud-section { margin-bottom: 12px; }
.hud-head { margin-bottom: 8px; }
.hud-t { font-size: 14px; font-weight: 700; color: var(--txt-1); }
.hud-sub { font-size: 11.5px; color: var(--txt-3); margin-top: 2px; }
.hud-card {
  background: var(--card); border-radius: 14px; padding: 12px 13px;
  margin-bottom: 10px; box-shadow: var(--card-shadow);
}
.hud-card.self { border-left: 3px solid var(--accent); }
.hud-top { display: flex; align-items: center; gap: 7px; }
.hud-name { font-size: 14px; font-weight: 700; color: var(--txt-1); margin-right: 5px; }
.alert-line {
  display: inline-flex; align-items: center; gap: 4px;
  margin-top: 8px; padding: 6px 10px; border-radius: 9px; font-size: 12px; font-weight: 600;
}
.alert-line.warn { background: rgba(240,160,32,.14); color: var(--warn); }
.alert-line.danger { background: rgba(255,90,95,.14); color: var(--danger); }
.mc-row { display: flex; align-items: baseline; justify-content: space-between; margin-top: 8px; }
.mc-k { font-size: 12.5px; color: var(--txt-3); }
.mc-v { font-size: 13px; font-weight: 600; color: var(--txt-1); }
.mc-v.dim { font-size: 11.5px; font-weight: 400; color: var(--txt-3); }
.mc-supply {
  margin-top: 8px; padding: 9px 11px; border-radius: 10px; background: var(--card-2);
}
.ms-row2 { display: flex; align-items: center; gap: 7px; margin-bottom: 6px; }
.ms-k { font-size: 11.5px; color: var(--txt-3); flex: 0 0 60px; }
.ms-bar { flex: 1; height: 6px; border-radius: 3px; background: rgba(127,127,127,.20); overflow: hidden; }
.ms-fill { height: 100%; border-radius: 3px; transition: width .3s; }
.ms-fill.water { background: #38BDF8; }
.ms-fill.carb { background: #FFB020; }
.ms-fill.sodium { background: #A78BFA; }
.ms-v { font-size: 11px; color: var(--txt-2); flex: 0 0 auto; font-variant-numeric: tabular-nums; }
.hud-meta {
  display: flex; gap: 14px; margin-top: 9px; font-size: 12px; color: var(--txt-2);
}

/* ---------- 负重明细 ---------- */
.ts-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
.ts-card {
  background: var(--card); border-radius: 14px; padding: 12px 13px;
  box-shadow: var(--card-shadow);
}
.ts-card .name { font-size: 13.5px; font-weight: 600; color: var(--txt-1); }
.ts-card .role { font-size: 11.5px; color: var(--txt-3); }
.stats { display: flex; gap: 8px; margin-top: 10px; }
.s-cell {
  flex: 1; padding: 9px 10px; border-radius: 10px; background: var(--card-2);
  display: flex; flex-direction: column; gap: 2px;
  font-size: 11px; color: var(--txt-3);
}
.s-cell .v { font-size: 16px; font-weight: 700; color: var(--txt-1); font-variant-numeric: tabular-nums; }
.s-cell.warn .v { color: var(--warn); }
.s-cell.bad .v { color: var(--danger); }
.bar-row { margin-top: 10px; }
.bar-bg { height: 6px; border-radius: 3px; background: rgba(127,127,127,.20); overflow: hidden; }
.bar-fill { height: 100%; background: var(--accent); border-radius: 3px; }
.bar-fill.warn { background: var(--danger); }
.bar-text { display: block; font-size: 11px; color: var(--txt-3); margin-top: 5px; }

/* ---------- 身体状况 ---------- */
.my-health { margin-top: 10px; padding: 10px 12px; border-radius: 11px; background: var(--card-2); }
.hs-cell { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.hs-v { font-size: 17px; font-weight: 700; color: var(--txt-1); font-variant-numeric: tabular-nums; }
.hs-u { font-size: 10.5px; font-weight: 500; color: var(--txt-3); margin-left: 1px; }
.hs-l { font-size: 10.5px; color: var(--txt-3); }
.health-form { margin-top: 12px; }
.hf-row { display: flex; gap: 8px; }
.hf-in {
  flex: 1; width: 100%; box-sizing: border-box;
  padding: 10px 11px; border-radius: 10px; font-size: 13px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
}
.hf-in::placeholder { color: var(--txt-3); }
.hf-pick { appearance: none; -webkit-appearance: none; }
.hf-btns { display: flex; gap: 8px; margin-top: 12px; }
.hf-btn {
  flex: 1; text-align: center; padding: 10px 0; border-radius: 10px; font-size: 13px;
}
.hf-btn.ghost { background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line); }
.hf-btn.primary { background: var(--accent); color: var(--accent-ink); font-weight: 600; }
.hl-row {
  display: flex; align-items: center; gap: 6px;
  padding: 9px 0; border-bottom: 1px solid var(--line);
}
.hl-row:last-child { border-bottom: 0; }
.hs-pill { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
.hs-pill.none { opacity: .45; }

/* ---------- 装备钦点 ---------- */
.ga-row {
  display: flex; align-items: center; gap: 8px;
  padding: 9px 0; border-bottom: 1px solid var(--line);
}
.ga-row:last-of-type { border-bottom: 0; }
.ga-name { font-size: 13.5px; font-weight: 600; color: var(--txt-1); }
.ga-qty { font-size: 12px; color: var(--txt-3); font-weight: 400; }
.ga-del {
  font-size: 12px; padding: 5px 11px; border-radius: 8px;
  background: rgba(255,90,95,.12); color: var(--danger);
}
.ts-in {
  width: 100%; box-sizing: border-box;
  padding: 10px 11px; border-radius: 10px; font-size: 13px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
}
.ts-in::placeholder { color: var(--txt-3); }

/* ---------- 装备检索 ---------- */
.ts-search {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 13px; border-radius: 12px; margin-bottom: 10px;
  background: var(--card); box-shadow: var(--card-shadow);
}
.ts-search .icon { font-size: 15px; color: var(--txt-3); }
.ts-search input {
  flex: 1; border: 0; background: transparent; outline: none;
  font-size: 13.5px; color: var(--txt-1);
}
.ts-search input::placeholder { color: var(--txt-3); }
.ts-result-list { display: flex; flex-direction: column; gap: 10px; }
.ts-hit {
  background: var(--card); border-radius: 14px; padding: 12px 13px;
  box-shadow: var(--card-shadow);
}
.ts-hit .top { display: flex; align-items: center; gap: 8px; }
.holder-avatar {
  width: 34px; height: 34px; border-radius: 50%; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700; color: #fff;
}
.holder-nm { font-size: 14px; font-weight: 700; color: var(--txt-1); margin-right: 5px; }
.holder-mark {
  font-size: 10px; padding: 1px 5px; border-radius: 4px;
  background: var(--accent-soft); color: var(--accent);
}
.item-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.item-chip {
  padding: 5px 10px; border-radius: 999px; font-size: 12px;
  background: var(--card-2); color: var(--txt-1);
}
.item-chip .meta { color: var(--txt-3); }

/* ---------- 空态 ---------- */
.ts-empty {
  padding: 22px 16px; text-align: center; font-size: 12.5px; color: var(--txt-3);
  background: var(--card); border-radius: 14px; box-shadow: var(--card-shadow);
}
.ts-empty .role { font-size: 11.5px; color: var(--txt-3); }

/* ---------- 弹层 ---------- */
.mask {
  position: fixed; inset: 0; z-index: 900;
  background: rgba(0,0,0,.55);
  display: flex; align-items: flex-end; justify-content: center;
}
.sheet {
  width: 100%; max-width: 560px; max-height: 82vh; overflow-y: auto;
  box-sizing: border-box; padding: 18px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  background: var(--card); border-radius: 18px 18px 0 0;
}
.plan-pick {
  padding: 12px 13px; border-radius: 11px; margin-bottom: 7px; font-size: 13.5px;
  background: var(--card-2); color: var(--txt-1); border: 1px solid transparent;
}
.plan-pick.on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.picker-box {
  width: 100%; box-sizing: border-box; appearance: none; -webkit-appearance: none;
  padding: 11px 12px; border-radius: 10px; font-size: 13.5px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
}
.foot-blank { height: 18px; }
</style>
