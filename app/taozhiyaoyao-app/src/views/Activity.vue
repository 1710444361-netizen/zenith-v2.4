<template>
  <div class="act-page">
    <!-- ================= 未开始 ================= -->
    <template v-if="phase === 'idle'">
      <div class="pghd">
        <div class="pgb" @click="back">‹ 返回</div>
        <div class="pgt">进行中</div>
      </div>
      <div class="idle-wrap">
        <div class="idle-greet">Good Day, {{ userName || '山友' }}</div>
        <div class="idle-title">准备开始一场<br />户外活动</div>

        <!-- 大色块 CTA -->
        <div class="idle-tile tile-orange" @click="openSetup">
          <div class="it-cap">ACTIVITY</div>
          <div class="it-title">开始计时</div>
          <div class="it-sub">实时累计热量 · 水分 · 距离</div>
          <div class="it-play"><TIcon name="play" /></div>
        </div>

        <div class="idle-grid">
          <div class="ig-cell tile-emergency" @click="go('/firstaid')">
            <div class="ig-cap">急救应急</div>
            <div class="ig-t">第一时间处理</div>
          </div>
          <div class="ig-cell tile-handbook" @click="go('/handbook')">
            <div class="ig-cap">知识手册</div>
            <div class="ig-t">查阅知识</div>
          </div>
        </div>

        <div class="idle-foot">
          <div class="li">· ACSM 模型自动计算累计热量与失水</div>
          <div class="li">· 食物补给单独立录入、独立计算、独立食用</div>
          <div class="li">· 补给重量与体积都计入总背负；吃掉一份，负重下降、背包空间释放</div>
          <div class="li">· 只有食品 / 饮品可点「吃」；手机证件等记入随身物资，只计重</div>
          <div class="li">· 离线可用，全部数据本地存储</div>
        </div>
      </div>
    </template>

    <!-- ================= 进行中 ================= -->
    <template v-else-if="phase === 'running' && session">
      <!-- slim 顶栏 -->
      <div class="slim-bar">
        <div class="l">
          <span class="pgb slim-back" @click="back">‹</span>
          <span class="dot-live" :class="{ 'dot-pause': paused }"></span>
          <span class="t-cap nm">{{ session.name }}</span>
          <span class="st-tag" :class="paused ? 'st-pause' : 'st-move'">{{ paused ? '已暂停' : '行进中' }}</span>
        </div>
        <div class="r t-mono">{{ movingLabel }}</div>
      </div>

      <!-- 醒目暂停按钮 -->
      <div class="pause-btn" :class="{ 'is-paused': paused }" @click="togglePause">
        <span class="pb-icon"><TIcon :name="paused ? 'play' : 'pause'" /></span>
        <div class="pb-col">
          <span class="pb-txt">{{ paused ? '继续行进' : '暂停行程' }}</span>
          <span class="pb-sub">{{ paused ? '恢复计时与消耗累加' : '暂停后计时与消耗同时冻结' }}</span>
        </div>
      </div>
      <div class="hero-meta">
        <span class="t-mute">行进 {{ movingLabel }} · 暂停 {{ pausedLabel }}</span>
        <span class="t-mute">累计爬升 ↑{{ ascentDone }} m · 下降 ↓{{ rc.doneDescentM }} m</span>
      </div>

      <!-- ========== GPX 立体轨迹 ========== -->
      <div class="surface gpx-card">
        <div class="gc-hd">
          <span class="t-label">
            立体轨迹
            <span class="gc-src" :class="{ on: t3dSource === 'gps' }">
              {{ t3dSource === 'gps' ? '定位实测' : '计划轨迹' }}
            </span>
          </span>
          <span class="right gc-hd-r">
            <span class="t-mono">{{ rc.doneKm }} / {{ rc.totalKm }} km · {{ ringPct }}%</span>
            <span class="tv-switch">
              <span class="tv-opt" :class="{ on: trackView === '2d' }" @click="trackView = '2d'">2D</span>
              <span class="tv-opt" :class="{ on: trackView === '3d' }" @click="trackView = '3d'">3D</span>
            </span>
            <span class="gc-3d" @click="openTrack3D">全屏 3D ›</span>
          </span>
        </div>

        <template v-if="t3dPoints.length">
          <!-- 3D 立体幕帘 -->
          <div v-if="trackView === '3d'" class="g3">
            <Track3DCanvas
              :points="t3dPoints"
              :progress-km="t3dKm"
              :progress-exact="t3dExact"
              :theme="t3dTheme"
              :height="165"
              :placeholder="''"
            />
            <div class="g3-axis">
              <span class="g3-ax">0 km</span>
              <span class="g3-ax t-mono">{{ t3dMinEle }} ~ {{ t3dMaxEle }} m</span>
              <span class="g3-ax t-mono">{{ t3dAxisKm }} km</span>
            </div>
          </div>
          <!-- 2D 俯视平面 -->
          <div v-else class="g3">
            <Track2DCanvas
              :points="t3dPoints"
              :progress-km="t3dKm"
              :progress-exact="t3dExact"
              :theme="t3dTheme"
              :height="165"
              :placeholder="''"
            />
            <ElevationProfile :points="profilePoints" :progress="track2dProgress" />
          </div>

          <div class="gc-readout">
            <div class="gcr-cell">
              <span class="gcr-k">当前位置</span>
              <span class="gcr-v t-mono">{{ rc.gpxUsed ? rc.gpxEle : rc.doneKm }}</span>
              <span class="gcr-u">{{ rc.gpxUsed ? 'm 海拔' : 'km' }}</span>
            </div>
            <div class="gcr-cell">
              <span class="gcr-k">累计爬升</span>
              <span class="gcr-v t-mono">↑{{ rc.doneAscentM }}</span>
              <span class="gcr-u">m</span>
            </div>
            <div class="gcr-cell">
              <span class="gcr-k">累计下降</span>
              <span class="gcr-v t-mono">↓{{ rc.doneDescentM }}</span>
              <span class="gcr-u">m</span>
            </div>
            <div class="gcr-cell">
              <span class="gcr-k">前方爬升</span>
              <span class="gcr-v t-mono">↑{{ rc.remainAscentM }}</span>
              <span class="gcr-u">m</span>
            </div>
          </div>
        </template>
        <div v-else class="gc-empty">该行程还没有轨迹：开启手机定位，或导入 GPX、为分段填写爬升 / 下降，这里就会生成立体路线图</div>

        <!-- 里程校准 -->
        <div class="km-block">
          <div class="km-row">
            <input class="input flex-1" type="number" inputmode="decimal" placeholder="填入已行进里程 km" :value="doneKmInput" @input="onDoneKm" />
            <span class="km-total t-mono">/ {{ rc.totalKm }} km</span>
            <span v-if="!progressAuto" class="pill sm ghost" @click="clearDoneKm">清除</span>
          </div>
          <div v-if="rc.cur" class="seg-now">
            <div class="seg-line">
              <span class="sl-k">第 {{ rc.curIndex + 1 }} / {{ segCount }} 段 · {{ rc.cur.name }}</span>
              <span class="sl-v t-mono">{{ rc.inSegKm }} / {{ rc.cur.distance }} km · 本段 ↑{{ rc.cur.ascent }} m</span>
            </div>
            <div class="seg-bar"><div class="seg-fill" :style="{ width: rc.cur.progressPct + '%' }"></div></div>
          </div>
          <div class="km-hint">{{ progressAuto ? '未填里程：按计划均速估算位置' : '实测里程：已按 GPX 轨迹定位，并重算累计消耗与失水（补给账目不变）' }}</div>

          <div v-if="trackImport" class="km-imp">
            <div class="ki-hd">
              <span class="ki-tag">实测轨迹</span>
              <span class="ki-name">{{ trackImport.fileName }}</span>
              <span class="pill sm ghost" @click="removeImportedTrack">移除</span>
            </div>
            <span class="ki-sub t-mono">{{ trackImport.pointCount }} 点 · {{ trackImport.totalKm }} km · ↑{{ trackImport.ascentM }} m ↓{{ trackImport.descentM }} m</span>
          </div>
          <template v-else>
            <div class="km-tools">
              <span class="pill sm accent" @click="onImportTrackFile">导入轨迹回填</span>
              <span class="pill sm ghost" @click="onImportTrackText">粘贴 GPX</span>
              <span class="pill sm ghost" @click="toggleGps">{{ gpsOn ? '停止定位' : '开定位自动记' }}</span>
            </div>
            <div class="km-hint km-hint2">两条路都行：开上面的定位让手机自己记里程（不填任何东西）；或者用惯用的户外 app 记录 → 导出 GPX → 发给自己 → 从这里导入回填。</div>
          </template>
        </div>
      </div>

      <!-- ========== GPS 定位 · 实测里程 ========== -->
      <!-- 放在立体轨迹正下方：定位算出来的里程就是上面那张图里「当前位置」的依据，
           两件事分开摆会让人以为是两套数 -->
      <div class="surface loc-card">
        <div class="gc-hd">
          <span class="t-label"><TIcon name="location" :size="15" /> GPS 定位 · 实测里程</span>
          <span class="right t-mono gc-hd-r">
            <span v-if="gpsOn" class="loc-live">● 记录中</span>
            <span v-else>{{ gps.pts ? gps.pts + ' 点' : '未开启' }}</span>
          </span>
        </div>

        <div class="loc-grid">
          <div class="lg-cell">
            <span class="lg-k">实测里程</span>
            <span class="lg-v t-mono">{{ gps.km.toFixed(2) }}</span>
            <span class="lg-u">km</span>
          </div>
          <div class="lg-cell">
            <span class="lg-k">海拔</span>
            <span class="lg-v t-mono">{{ gps.ele == null ? '—' : gps.ele }}</span>
            <span class="lg-u">m</span>
          </div>
          <div class="lg-cell">
            <span class="lg-k">精度</span>
            <span class="lg-v t-mono">{{ gps.acc || '—' }}</span>
            <span class="lg-u">±m</span>
          </div>
          <div class="lg-cell">
            <span class="lg-k">累计爬升</span>
            <span class="lg-v t-mono">{{ gps.hasEle ? gps.ascent : '—' }}</span>
            <span class="lg-u">m</span>
          </div>
        </div>

        <div v-if="gps.lat" class="loc-ll t-mono">{{ gps.lat.toFixed(5) }}, {{ gps.lon.toFixed(5) }}</div>
        <div class="km-hint">{{ gpsHint }}</div>

        <div class="km-tools">
          <span class="pill sm accent" @click="toggleGps">{{ gpsOn ? '停止定位' : '开启定位' }}</span>
          <span class="pill sm ghost" @click="syncGpsKm">用作实测里程</span>
          <span class="pill sm ghost" @click="openTrack3D">全屏 3D 轨迹</span>
          <span v-if="gps.pts" class="pill sm ghost" @click="clearGps">清除轨迹</span>
        </div>
      </div>

      <!-- ========== 紧急求助 ========== -->
      <!-- 一键把带坐标的求救短信交给系统短信：本页是最可能出事时开着的页面，
           不能要求用户先想起来「工具箱里还有个一键救援」 -->
      <div class="surface sos-card">
        <div class="gc-hd">
          <span class="t-label"><TIcon name="shield" :size="15" /> 紧急求助</span>
          <span class="right t-mute">{{ sosContacts.length }} 位紧急联系人</span>
        </div>

        <pre class="sos-msg">{{ sosPreview }}</pre>

        <div class="sos-acts">
          <span class="pill sos-solid" @click="sendSos">一键发给紧急联系人</span>
          <span class="pill ghost" @click="copySos">复制</span>
          <span class="pill ghost" @click="call110">110</span>
        </div>
        <div class="km-hint km-hint2">点一下会打开系统短信，收件人（全部紧急联系人）与正文都已填好，你确认后按发送。App 无权代你静默发送短信，这是 Android 的限制，也是必要的边界。</div>

        <div class="km-tools">
          <span class="pill sm ghost" @click="addSosContact">＋ 添加联系人</span>
          <span class="pill sm ghost" @click="go('/sos')">完整救援页</span>
          <span class="pill sm ghost" @click="refreshSosPos">重新取位置</span>
        </div>
      </div>

      <!-- ========== 四个环状图 ========== -->
      <div class="ring-grid">
        <div class="rg-cell">
          <div class="mini-ring" :style="{ background: ringKcalStyle }">
            <div class="mr-in"><span class="mr-v t-mono">{{ kcalPct }}</span><span class="mr-u">%</span></div>
          </div>
          <div class="rg-txt">
            <span class="rg-k">热量消耗</span>
            <span class="rg-v t-mono">{{ burn.totalKcal }}</span>
            <span class="rg-u">kcal · {{ burn.perHourKcal }}/h</span>
          </div>
        </div>
        <div class="rg-cell">
          <div class="mini-ring" :style="{ background: ringWaterStyle }">
            <div class="mr-in"><span class="mr-v t-mono">{{ waterPct }}</span><span class="mr-u">%</span></div>
          </div>
          <div class="rg-txt">
            <span class="rg-k">水分流失</span>
            <span class="rg-v t-mono">{{ fluid.totalMl }}</span>
            <span class="rg-u">ml · {{ fluid.perHourMl }}/h</span>
          </div>
        </div>
      </div>
      <div class="ring-grid">
        <div class="rg-cell">
          <div class="mini-ring" :style="{ background: ringSupplyStyle }">
            <div class="mr-in"><span class="mr-v t-mono">{{ supplyPct }}</span><span class="mr-u">%</span></div>
          </div>
          <div class="rg-txt">
            <span class="rg-k">补给剩余</span>
            <span class="rg-v t-mono">{{ supplyReport.energy.remainKcal }}</span>
            <span class="rg-u">kcal · {{ supplyReport.remainQty }} 份</span>
          </div>
        </div>
        <div class="rg-cell">
          <div class="mini-ring" :style="{ background: ringPackStyle }">
            <div class="mr-in"><span class="mr-v t-mono">{{ volPct }}</span><span class="mr-u">%</span></div>
          </div>
          <div class="rg-txt">
            <span class="rg-k">背包占用</span>
            <span class="rg-v t-mono">{{ packLiveKg }}</span>
            <span class="rg-u">kg · 空间 {{ supplyReport.volume.freeL }}L</span>
          </div>
        </div>
      </div>

      <!-- ========== 平衡账 ========== -->
      <div class="balance-row">
        <div class="bal-cell">
          <span class="bc-k">热量平衡</span>
          <span class="bc-v t-mono" :class="kcalCls">{{ body.balanceKcal }}</span>
          <span class="bc-s">{{ body.kcalStatus }}</span>
        </div>
        <div class="bal-cell">
          <span class="bc-k">水分平衡</span>
          <span class="bc-v t-mono" :class="fluidCls">{{ body.fluidBalanceMl }}</span>
          <span class="bc-s">{{ body.fluidStatus }}</span>
        </div>
        <div class="bal-cell">
          <span class="bc-k">钠缺口</span>
          <span class="bc-v t-mono" :class="body.sodiumGapMg > 1000 ? 'bc-warn' : 'bc-ok'">{{ body.sodiumGapMg }}</span>
          <span class="bc-s">目标 {{ body.sodiumTargetMg }} mg</span>
        </div>
      </div>

      <!-- ========== 食物补给单 ========== -->
      <div class="surface">
        <div class="row-between sec-hd" @click="toggleSection('supplies')">
          <span class="t-label">食物补给单</span>
          <span class="right t-mute">{{ exp.supplies ? '▾' : '▸' }}</span>
        </div>
        <template v-if="exp.supplies">
          <div v-if="supplyReport.count > 0" class="sup-sum">
            <div class="ss-cell"><span class="ss-k">剩余份数</span><span class="ss-v">{{ supplyReport.remainQty }}</span></div>
            <div class="ss-cell"><span class="ss-k">剩余热量</span><span class="ss-v">{{ supplyReport.energy.remainKcal }}</span></div>
            <div class="ss-cell"><span class="ss-k">补给重量</span><span class="ss-v">{{ supplyReport.weight.remainKg }} kg</span></div>
            <div class="ss-cell"><span class="ss-k">补给体积</span><span class="ss-v">{{ supplyReport.volume.remainL }} L</span></div>
          </div>

          <div v-for="row in activeSupplies" :key="row.key" class="supply-row">
            <div class="supply-info">
              <div class="t-cap">{{ row._name }}</div>
              <div class="t-mute">{{ row._meta }}</div>
            </div>
            <div class="supply-ctrls">
              <span class="supply-qty t-mono">{{ row.used }}/{{ row.qty }}</span>
              <span class="pill sm primary" @click="consumeOne(row.key)">吃</span>
              <span class="pill sm ghost" @click="addOne(row.key, 'supply')">＋</span>
              <span class="pill sm ghost" @click="removeOne(row.key, 'supply')">－</span>
            </div>
          </div>
          <div v-if="activeSupplies.length === 0" class="supply-empty">补给单为空，可在下方独立录入</div>

          <div class="sup-add">
            <div class="small sup-tip">独立录入（单份口径）· 食品饮品进补给单，手机证件等自动进随身物资 · 重量 / 体积 / 热量留空时按内置补给库带出</div>
            <div class="row gap">
              <input class="input flex-1" placeholder="补给名，如 士力架 / 能量胶" v-model="supForm.name" />
              <input class="input w60" type="number" placeholder="份数" v-model="supForm.qty" />
            </div>
            <div class="row gap mt">
              <input class="input flex-1" type="number" placeholder="单份重量 g" v-model="supForm.weightG" />
              <input class="input flex-1" type="number" placeholder="单份体积 L" v-model="supForm.volumeL" />
              <input class="input flex-1" type="number" placeholder="热量 kcal" v-model="supForm.kcal" />
            </div>
            <div class="pill primary block" @click="addSupplyItem">＋ 加入补给单</div>
          </div>

          <div class="cap-line">
            <span class="cl-k">背包容量 {{ packCapL }} L</span>
            <span class="cl-v">已占用 {{ supplyReport.volume.allL }} L · 剩余 {{ supplyReport.volume.freeL }} L</span>
            <span class="cl-btn" @click="editCapacity">修改</span>
          </div>
          <div class="cap-bar"><div class="cap-fill" :style="{ width: capPct + '%' }"></div></div>
          <div class="small cap-note">占用构成：补给 {{ supplyReport.volume.remainL }} L ＋ 随身 {{ supplyReport.volume.carryL }} L（已吃掉释放 {{ supplyReport.volume.releasedL }} L）。吃掉一份补给：负重立即回落，占用体积同步释放为背包剩余空间。</div>

          <div v-if="supplyReport.need.kcal > 0" class="cover-block">
            <div class="row-between mb-tight">
              <span class="t-label">补给覆盖</span>
              <span class="right t-mute">需求 {{ supplyReport.need.kcal }} kcal</span>
            </div>
            <div class="meter-line">
              <span class="ml-k">热量</span>
              <div class="meter"><div class="meter-fill ok" :style="{ width: Math.min(100, supplyReport.cover.kcalPct) + '%' }"></div></div>
              <span class="ml-v t-mono">{{ supplyReport.cover.kcalPct }}%</span>
            </div>
            <div class="meter-line">
              <span class="ml-k">碳水</span>
              <div class="meter"><div class="meter-fill ok" :style="{ width: Math.min(100, supplyReport.cover.carbPct) + '%' }"></div></div>
              <span class="ml-v t-mono">{{ supplyReport.cover.carbPct }}%</span>
            </div>
            <div class="meter-line">
              <span class="ml-k">饮水</span>
              <div class="meter"><div class="meter-fill" :style="{ width: Math.min(100, supplyReport.cover.waterPct) + '%' }"></div></div>
              <span class="ml-v t-mono">{{ supplyReport.cover.waterPct }}%</span>
            </div>
          </div>

          <div v-for="(w, i) in supplyReport.warnings" :key="'warn' + i" class="sup-warn">{{ w }}</div>
        </template>
      </div>

      <!-- ========== 随身物资 ========== -->
      <div class="surface">
        <div class="row-between sec-hd" @click="toggleSection('carries')">
          <span class="t-label">随身物资 <span class="t-mute">（非食用 · 仅计重）</span></span>
          <span class="right t-mute">{{ exp.carries ? '▾' : '▸' }}</span>
        </div>
        <template v-if="exp.carries">
          <div v-for="row in carriesView" :key="row.key" class="supply-row">
            <div class="supply-info">
              <div class="t-cap">{{ row._name }}</div>
              <div class="t-mute">随身携带 · {{ row._weightLabel }}</div>
            </div>
            <div class="supply-ctrls">
              <span class="supply-qty t-mono">x{{ row.qty }}</span>
              <span class="pill sm ghost" @click="addOne(row.key, 'carry')">＋</span>
              <span class="pill sm ghost" @click="removeOne(row.key, 'carry')">－</span>
            </div>
          </div>
          <div v-if="carriesView.length === 0" class="supply-empty">暂无随身物资（手机 / 证件 / 头灯等）</div>
          <div class="row gap mt">
            <input class="input flex-1" placeholder="物资名，如 手机 / 身份证" v-model="carryKey" />
            <input class="input w65" type="number" v-model="carryQty" />
            <span class="pill sm ghost add-carry" @click="addCarryItem">添加</span>
          </div>
        </template>
      </div>

      <!-- ========== 更多数据 ========== -->
      <div class="surface">
        <div class="row-between sec-hd" @click="toggleSection('more')">
          <span class="t-label">更多数据</span>
          <span class="right t-mute">{{ exp.more ? '▾' : '▸' }}</span>
        </div>
        <template v-if="exp.more">
          <!-- 环境 -->
          <div class="more-block first">
            <div class="mb-row">
              <span class="mb-k">环境</span>
              <span class="mb-v t-mute">{{ env.tempC }}℃ · 湿度 {{ env.humidity }}% · {{ env.altitudeM }} m · {{ envTerrainName }}</span>
              <span class="mb-edit" @click="openEnv">修改</span>
            </div>
          </div>

          <!-- 实时建议 -->
          <div v-if="live && live.advice.length" class="more-block">
            <div class="mb-title">实时建议</div>
            <div v-for="(a, i) in live.advice" :key="'ad' + i" class="advice-row" :class="a.level">
              <span class="adv-dot" :class="'dot-' + a.level"></span>
              <span class="ai"><TIcon :name="ticon(a.icon)" /></span>
              <span>{{ a.text }}</span>
            </div>
          </div>

          <!-- 下一小时补给目标 -->
          <div v-if="live" class="more-block">
            <div class="mb-title">下一小时补给目标</div>
            <div class="meter-block">
              <div class="meter-line">
                <span class="ml-k">g 碳水</span>
                <div class="meter"><div class="meter-fill ok" :style="{ width: pct(live.nextHour.carbG, 120) }"></div></div>
                <span class="ml-v t-mono">{{ live.nextHour.carbG }}</span>
              </div>
              <div class="meter-line">
                <span class="ml-k">ml 水</span>
                <div class="meter"><div class="meter-fill" :style="{ width: pct(live.nextHour.waterMl, 1000), background: waterBarColor }"></div></div>
                <span class="ml-v t-mono">{{ live.nextHour.waterMl }}</span>
              </div>
              <div class="meter-line">
                <span class="ml-k">mg 钠</span>
                <div class="meter"><div class="meter-fill" :style="{ width: pct(live.nextHour.sodiumMg, 1500) }"></div></div>
                <span class="ml-v t-mono">{{ live.nextHour.sodiumMg }}</span>
              </div>
            </div>
          </div>

          <!-- 体能分配 -->
          <div v-if="live" class="more-block">
            <div class="mb-title">体能分配</div>
            <div class="meter-block">
              <div class="meter-line">
                <span class="ml-k">实时负重</span>
                <div class="meter"><div class="meter-fill" :style="{ width: pct(live.load.pctOfBody * 3, 100), background: live.load.color }"></div></div>
                <span class="ml-v t-mono">{{ packLiveKg }}kg · {{ live.load.pctOfBody }}%</span>
              </div>
              <div class="meter-line">
                <span class="ml-k">水分</span>
                <div class="meter"><div class="meter-fill" :style="{ width: levelWidthPct(live.status.waterLevel), background: levelColor(live.status.waterLevel) }"></div></div>
                <span class="ml-v t-mono">{{ live.balance.waterMl }} ml</span>
              </div>
              <div class="meter-line">
                <span class="ml-k">热量</span>
                <div class="meter"><div class="meter-fill" :style="{ width: levelWidthPct(live.status.kcalLevel), background: levelColor(live.status.kcalLevel) }"></div></div>
                <span class="ml-v t-mono">{{ live.balance.kcal }} kcal</span>
              </div>
            </div>
            <div class="load-breakdown">
              <span class="lb-main">总背负 {{ packLiveKg }} kg</span>
              <span class="lb-sub">基础装备 {{ packBaseKg }} kg ＋ 补给 {{ packSupplyKg }} kg ＋ 随身 {{ carryKg }} kg（已吃掉 {{ packConsumedKg }} kg）</span>
            </div>
          </div>

          <!-- 综合建议 -->
          <div v-if="combinedAdvice.length" class="more-block">
            <div class="mb-title">综合建议</div>
            <div v-for="(a, i) in combinedAdvice" :key="'ca' + i" class="advice-row" :class="a.level">
              <span class="adv-dot" :class="'dot-' + a.level"></span>
              <span>{{ a.text }}</span>
            </div>
          </div>

          <!-- 身体状况登记 -->
          <div class="more-block">
            <div class="mb-title">身体状况登记</div>
            <div class="pill primary inline" @click="openPhysio">+ 登记一次身体状况</div>
            <div v-if="!physioHistory.length" class="t-mute no-physio">暂无登记</div>
            <div v-for="item in physioHistory" :key="item.id || item.time" class="physio-row">
              <div class="physio-row-l">
                <span class="t-mute">{{ item.time }}</span>
                <span v-if="item.fatigueScore > 0" class="physio-fatigue t-mute">疲劳 {{ item.fatigueScore }}/10</span>
              </div>
              <div v-if="item.feeling" class="physio-feeling t-mute">{{ item.feeling }}</div>
            </div>
          </div>

          <!-- 应急手册 -->
          <div class="more-block">
            <div class="mb-title">应急手册</div>
            <div class="row gap">
              <span class="pill ghost flex-1 center" @click="go('/firstaid')">急救应急</span>
              <span class="pill ghost flex-1 center" @click="go('/handbook')">知识手册</span>
            </div>
          </div>

          <div class="pill end-btn" @click="stopActivity">结束本次行程</div>
        </template>
      </div>

      <div class="foot-blank"></div>
    </template>

    <!-- ================= 开始设置弹层 ================= -->
    <div v-if="showSetup" class="act-setup-mask" @click.self="showSetup = false">
      <div class="act-setup">
        <div class="h3">开始一场活动</div>
        <div class="label">活动类型</div>
        <select class="input" v-model.number="form.activityIndex">
          <option v-for="(a, i) in ACTIVITY_OPTIONS" :key="a.key" :value="i">{{ a.name }}</option>
        </select>
        <div class="label">预计时长（小时）</div>
        <input class="input" type="number" inputmode="decimal" placeholder="8" v-model="form.planHours" />
        <div class="label">预计总爬升（米）</div>
        <input class="input" type="number" placeholder="800" v-model="form.ascentM" />
        <div class="label">体重（kg）</div>
        <input class="input" type="number" inputmode="decimal" placeholder="65" v-model="form.bodyWeight" />
        <div class="label">背包重量（kg）</div>
        <input class="input" type="number" inputmode="decimal" placeholder="8" v-model="form.packKg" />
        <div class="label">背包容量（L）</div>
        <input class="input" type="number" inputmode="decimal" placeholder="65" v-model="form.capacityL" />
        <div class="label">环境温度（℃）</div>
        <input class="input" type="number" inputmode="decimal" placeholder="20" v-model="form.tempC" />
        <div class="label">相对湿度（%）</div>
        <input class="input" type="number" placeholder="55" v-model="form.humidity" />
        <div class="label">活动海拔（m）</div>
        <input class="input" type="number" placeholder="500" v-model="form.altitudeM" />
        <div class="label">地形</div>
        <select class="input" v-model.number="form.terrainIndex">
          <option v-for="(t, i) in terrainNames" :key="t" :value="i">{{ t }}</option>
        </select>
        <div class="switch-row">
          <span>高温环境（≥28℃）</span>
          <button class="switch" type="button" :class="{ on: form.hot }" @click="form.hot = !form.hot"></button>
        </div>
        <div class="switch-row">
          <span>使用登山杖</span>
          <button class="switch" type="button" :class="{ on: form.hasPoles }" @click="form.hasPoles = !form.hasPoles"></button>
        </div>
        <div class="row gap mt">
          <div class="btn" @click="showSetup = false">取消</div>
          <div class="btn ok" @click="startActivity">开始计时</div>
        </div>
      </div>
    </div>

    <!-- ================= 环境修改弹层 ================= -->
    <div v-if="showEnv" class="act-setup-mask" @click.self="closeEnv">
      <div class="act-setup">
        <div class="h3">更新环境</div>
        <div class="small mb-tight">天气或海拔变化后即时重算需水、出汗与能耗</div>
        <div class="label">环境温度（℃）</div>
        <input class="input" type="number" inputmode="decimal" v-model="form.tempC" />
        <div class="label">相对湿度（%）</div>
        <input class="input" type="number" v-model="form.humidity" />
        <div class="label">当前海拔（m）</div>
        <input class="input" type="number" v-model="form.altitudeM" />
        <div class="label">地形</div>
        <select class="input" v-model.number="form.terrainIndex">
          <option v-for="(t, i) in terrainNames" :key="t" :value="i">{{ t }}</option>
        </select>
        <div class="row gap mt">
          <div class="btn" @click="closeEnv">取消</div>
          <div class="btn ok" @click="saveEnv">保存并重算</div>
        </div>
      </div>
    </div>

    <!-- ================= 体能登记弹层 ================= -->
    <div v-if="showPhysio" class="act-setup-mask" @click.self="closePhysio">
      <div class="act-setup">
        <div class="h3">登记身体状况</div>
        <div class="label">疲劳度（0 无疲劳 - 10 极限）</div>
        <input type="range" min="0" max="10" step="1" class="slider" v-model.number="physioForm.fatigueScore" />
        <div class="slider-val t-mono">{{ physioForm.fatigueScore }}</div>
        <div class="label">感受</div>
        <input class="input" placeholder="如：腿部发酸 / 精神好" v-model="physioForm.feeling" />
        <div class="label">备注</div>
        <textarea class="textarea" placeholder="如：右侧膝关节轻微不适" v-model="physioForm.note"></textarea>
        <div class="row gap mt">
          <div class="btn" @click="closePhysio">取消</div>
          <div class="btn ok" @click="savePhysio">保存</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * pages/activity —— 微信版「活动进行中」页 1:1 迁移
 * ------------------------------------------------------------------
 * 计算全部交给与微信版逐字节一致的 utils：pro.js（热量/水分/负载/补给核算）、
 * expedition.js（远征实时状态）、physio.js（体能登记与综合建议）、
 * body.js（身体档案）、gpx.js（轨迹解析）、track3d.js（立体幕帘绘制）。
 * 本页只负责状态机（idle / running + 暂停）、数据落库与渲染。
 */
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { mark } from '../utils/progress.js'
import { ticon } from '../utils/ticon.js'
import { pro as P, expedition as E, physio as PHYSIO, body as BODY, gpx as GPX, plan as planMod, biz as bizMod, call } from '../bridge.js'
import Track3DCanvas from '../components/Track3DCanvas.vue'
import Track2DCanvas from '../components/Track2DCanvas.vue'
import ElevationProfile from '../components/ElevationProfile.vue'
import TIcon from '../components/TIcon.vue'
// 定位记录与求救短信都是本页新增能力，逻辑放在 utils 里，
// 与「一键救援」页共用同一份文案与同一个号码表，避免两处各写一套。
import * as GEO from '../utils/geo.js'
import * as SOS from '../utils/sos.js'

/** 把当前轨迹交接给 /track3d 用的键（Track3D.vue 里同名同值） */
const LIVE_KEY = 'tzyy:track3d_live'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/start')

const STORAGE_KEY = 'activity_session'

const ACTIVITY_OPTIONS = [
  { key: 'hike_day', name: '轻量徒步', met: 4.3, icon: 'boot' },
  { key: 'hike_alpine', name: '中高海拔徒步', met: 6.0, icon: 'mountain' },
  { key: 'hike_camping', name: '野营重装', met: 6.5, icon: 'tent' },
  { key: 'scrambling', name: '攀爬 / 溯溪', met: 7.0, icon: 'climb' },
  { key: 'snow_mountain', name: '雪山攀登', met: 8.0, icon: 'mountain' },
  { key: 'alpine_climb', name: '技术高山攀登', met: 8.5, icon: 'rock' },
  { key: 'cycling', name: '公路骑行', met: 8.0, icon: 'bike' },
  { key: 'trailrun', name: '越野跑', met: 10.0, icon: 'run' },
  { key: 'skiing', name: '滑雪', met: 7.0, icon: 'ski' },
  { key: 'diving', name: '潜水', met: 7.0, icon: 'dive' },
  { key: 'moto', name: '自驾摩托', met: 3.5, icon: 'moto' },
]
const terrainNames = ['铺装石阶', '土路', '碎石', '横切密灌', '技术地形', '松软沙雪', '雪地']
const TERRAIN_KEYS = ['paved', 'dirt', 'gravel', 'bushwhack', 'technical', 'soft', 'snow']

/* ---------- 视图状态 ---------- */
const phase = ref('idle')
const session = ref(null)
const userName = ref('')
const showSetup = ref(false)
const showEnv = ref(false)
const showPhysio = ref(false)
const exp = reactive({ supplies: true, carries: false, more: false })
const carryKey = ref('')
const carryQty = ref('1')
const supForm = reactive({ name: '', qty: '1', weightG: '', volumeL: '', kcal: '' })
const physioForm = reactive({ bodyTemp: '36.8', fatigueScore: 5, feeling: '', note: '' })
const form = reactive({
  activityIndex: 0,
  planHours: '8',
  ascentM: '500',
  hot: false,
  hasPoles: false,
  bodyWeight: '',
  packKg: '',
  capacityL: '65',
  tempC: '20',
  humidity: '55',
  altitudeM: '500',
  terrainIndex: 1,
})

/* ---------- 运行期派生值（对应微信版 setData 的字段） ---------- */
const rt = reactive({
  movingLabel: '00:00',
  pausedLabel: '00:00',
  paused: false,
  doneKmInput: '',
  progressAuto: true,
  burn: { totalKcal: 0, perHourKcal: 0, metEff: 0 },
  fluid: { totalMl: 0, perHourMl: 0, sweatRateLh: 0 },
  body: { balanceKcal: 0, fluidBalanceMl: 0, sodiumGapMg: 0, sodiumTargetMg: 0, kcalStatus: '', fluidStatus: '', bodyDropPct: 0, hours: 0 },
  rc: { doneKm: 0, totalKm: 0, doneAscentM: 0, doneDescentM: 0, remainAscentM: 0, cur: null, curIndex: 0, inSegKm: 0, segments: [], gpxUsed: false, gpxEle: null, doneKmSource: 'manual' },
  rates: null,
  segCount: 0,
  ringPct: 0,
  ringKcalStyle: 'conic-gradient(#FF6B00 0 0%, rgba(127,127,127,0.18) 0 100%)',
  ringWaterStyle: 'conic-gradient(#38BDF8 0 0%, rgba(127,127,127,0.18) 0 100%)',
  ringSupplyStyle: 'conic-gradient(#FFB020 0 0%, rgba(127,127,127,0.18) 0 100%)',
  ringPackStyle: 'conic-gradient(#A78BFA 0 0%, rgba(127,127,127,0.18) 0 100%)',
  kcalPct: 0, waterPct: 0, supplyPct: 0, volPct: 0,
  ascentDone: 0, distDone: 0,
  activeSupplies: [],
  carriesView: [],
  supplyReport: { count: 0, remainQty: 0, weight: {}, volume: {}, energy: {}, need: {}, cover: {}, warnings: [] },
  carryKg: 0,
  packCapL: 65,
  capPct: 0,
  packBaseKg: 0,
  packLiveKg: 0,
  packSupplyKg: 0,
  packConsumedKg: 0,
  live: null,
  env: { tempC: 20, humidity: 55, altitudeM: 500, terrainKey: 'dirt' },
  envTerrainName: '土路',
  trackImport: null,
  physioHistory: [],
  combinedAdvice: [],
  t3dPoints: [],
  t3dKm: 0,
  t3dExact: false,
  t3dTheme: 'light',
  t3dAxisKm: 0,
  t3dMinEle: 0,
  t3dMaxEle: 0,
  /** 立体轨迹的来源：gps=手机定位实测，plan=行程计划 / 导入的 GPX */
  t3dSource: 'plan',
})

const paused = computed(() => rt.paused)
const movingLabel = computed(() => rt.movingLabel)
const pausedLabel = computed(() => rt.pausedLabel)
const rc = computed(() => rt.rc)
const burn = computed(() => rt.burn)
const fluid = computed(() => rt.fluid)
const body = computed(() => rt.body)
const live = computed(() => rt.live)
const env = computed(() => rt.env)
const envTerrainName = computed(() => rt.envTerrainName)
const supplyReport = computed(() => rt.supplyReport)
const activeSupplies = computed(() => rt.activeSupplies)
const carriesView = computed(() => rt.carriesView)
const doneKmInput = computed(() => rt.doneKmInput)
const progressAuto = computed(() => rt.progressAuto)
const trackImport = computed(() => rt.trackImport)
const physioHistory = computed(() => rt.physioHistory)
const combinedAdvice = computed(() => rt.combinedAdvice)
const segCount = computed(() => rt.segCount)
const ascentDone = computed(() => rt.ascentDone)
const packLiveKg = computed(() => rt.packLiveKg)
const packBaseKg = computed(() => rt.packBaseKg)
const packSupplyKg = computed(() => rt.packSupplyKg)
const packConsumedKg = computed(() => rt.packConsumedKg)
const carryKg = computed(() => rt.carryKg)
const packCapL = computed(() => rt.packCapL)
const capPct = computed(() => rt.capPct)
const supplyPct = computed(() => rt.supplyPct)
const volPct = computed(() => rt.volPct)
const ringPct = computed(() => rt.ringPct)
const ringKcalStyle = computed(() => rt.ringKcalStyle)
const ringWaterStyle = computed(() => rt.ringWaterStyle)
const ringSupplyStyle = computed(() => rt.ringSupplyStyle)
const ringPackStyle = computed(() => rt.ringPackStyle)
const kcalPct = computed(() => rt.kcalPct)
const waterPct = computed(() => rt.waterPct)
const t3dPoints = computed(() => rt.t3dPoints)
const t3dKm = computed(() => rt.t3dKm)
const t3dExact = computed(() => rt.t3dExact)
const t3dTheme = computed(() => rt.t3dTheme)
const t3dAxisKm = computed(() => rt.t3dAxisKm)
const t3dMinEle = computed(() => rt.t3dMinEle)
const t3dMaxEle = computed(() => rt.t3dMaxEle)
/* 轨迹图视图切换：3D 立体幕帘 / 2D 俯视平面 */
const trackView = ref('3d')
const track2dProgress = computed(() => Math.max(0, Math.min(1, (Number(ringPct.value) || 0) / 100)))
/* ElevationProfile 吃的是 {d, e}（d=累计米数，e=海拔），轨迹点集是 {km, ele}，这里做一层适配 */
const profilePoints = computed(() =>
  (t3dPoints.value || []).map((p) => ({ d: Number(p.km) * 1000 || 0, e: Number(p.ele) || 0 }))
)
const t3dSource = computed(() => rt.t3dSource)

/* ================= 定位（GPS） ================= */
const gpsTrack = ref(null)
const gpsOn = ref(false)
/** 是否用定位里程自动替换里程输入框。用户手填一次就关掉，避免刚填完又被覆盖 */
const gpsAuto = ref(true)
const gpsMsg = ref('')
let gpsWatchId = null
let gpsLastSync = 0
// hasEle：这条定位轨迹到底有没有高程。没有时「累计爬升」不能报 0 ——
// 那个 0 是「算不出来」，不是「一路没爬升」。
const gps = reactive({ km: 0, ascent: 0, lat: 0, lon: 0, ele: null, acc: 0, pts: 0, hasEle: false })

const gpsHint = computed(() => {
  if (gpsMsg.value) return gpsMsg.value
  if (gpsOn.value) {
    return '正在记录。里程 = 相邻两个有效点之间的球面距离累加；精度差、位移小于 6 米、速度明显跳变的点已丢弃，所以站着不动不会白涨里程。'
  }
  if (gps.pts) {
    return `上次记了 ${gps.pts} 个点 / ${gps.km.toFixed(2)} km。开启定位会接着往上记；「用作实测里程」把定位里程同步成上面那张图的位置。`
  }
  return '开启后按手机定位自己算实测里程，不依赖你手填；算出来的里程会同时驱动上面的立体轨迹位置与消耗重算。'
})

/* ================= 紧急求助 ================= */
const sosContacts = ref(SOS.getContacts())
const sosPos = ref(null)
const sosPeople = ref(1)
const sosNote = ref('')

/** 取求救用的坐标：优先正在记录的定位，其次轨迹上最后一个点，都没有则返回 null */
function currentSosPos() {
  if (sosPos.value && isFinite(Number(sosPos.value.latitude))) return sosPos.value
  const lp = GEO.lastPoint(gpsTrack.value)
  if (lp) return { latitude: lp.lat, longitude: lp.lon, altitude: lp.ele, accuracy: lp.acc }
  return null
}

const sosPreview = computed(() => {
  const s = session.value
  const st = gpsTrack.value ? GEO.trackStats(gpsTrack.value) : null
  return SOS.buildMessage({
    pos: currentSosPos(),
    plan: s
      ? {
          name: s.name,
          km: Number(rt.rc.totalKm) || Number(s.plannedDistanceKm) || 0,
          ascentM: Number(s.plannedAscentM) || 0,
          days: SOS.planDays(s),
        }
      : null,
    people: sosPeople.value,
    note: sosNote.value,
    track: st && st.km > 0 ? `GPS 已记录 ${st.km.toFixed(2)} km / ${st.points} 点` : '',
  })
})

const kcalCls = computed(() => (rt.body.balanceKcal < -800 ? 'bc-bad' : rt.body.balanceKcal < 0 ? 'bc-warn' : 'bc-ok'))
const fluidCls = computed(() => (rt.body.bodyDropPct > 4 ? 'bc-bad' : rt.body.bodyDropPct > 2 ? 'bc-warn' : 'bc-ok'))
const waterBarColor = computed(() => {
  const lv = rt.live && rt.live.status ? rt.live.status.waterLevel : ''
  return lv === 'danger' ? 'var(--danger)' : lv === 'warn' ? 'var(--warn)' : 'var(--accent-2)'
})

const pct = (v, total) => Math.max(0, Math.min(100, Math.round(((Number(v) || 0) / total) * 100))) + '%'
const levelColor = (lv) => (lv === 'danger' ? '#FF5A5F' : lv === 'warn' ? '#FFB020' : '#3FC970')
const levelWidthPct = (lv) => (lv === 'danger' ? 100 : lv === 'warn' ? 60 : 30) + '%'

/* ================= 存储 ================= */
function readSession() {
  try {
    const s = wx.getStorageSync(STORAGE_KEY)
    return s && s.startedAt ? s : null
  } catch (e) { return null }
}
function saveSession(s) {
  try { wx.setStorageSync(STORAGE_KEY, s) } catch (e) {}
}
function toast(title, icon = 'none', duration) {
  try { wx.showToast({ title, icon, duration }) } catch (e) {}
}

/* ================= 行走状态机 ================= */
function _movingMs(s) {
  if (!s) return 0
  const base = Number(s.movingMs)
  if (!isFinite(base) || base < 0) return Math.max(0, Date.now() - new Date(s.startedAt || Date.now()).getTime())
  if (s.paused) return base
  const since = new Date(s.lastResumeAt || s.startedAt || Date.now()).getTime()
  if (!isFinite(since)) return base
  return base + Math.max(0, Date.now() - since)
}
function _pausedMs(s) {
  if (!s) return 0
  let base = Number(s.pausedMs) || 0
  if (s.paused && s.pauseStartedAt) {
    const t = new Date(s.pauseStartedAt).getTime()
    if (isFinite(t)) base += Math.max(0, Date.now() - t)
  }
  return base
}
function _fmtDuration(ms) {
  ms = Math.max(0, Number(ms) || 0)
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  const p = (n) => (n < 10 ? '0' : '') + n
  return (h > 0 ? p(h) + ':' : '') + p(m) + ':' + p(sec)
}
const _settleMoving = (s) => Math.max(0, Math.round(_movingMs(s) / 1000) * 1000)

/* ================= GPX 立体轨迹 ================= */
let t3dCache = { sig: null, pts: [], minEle: 0, maxEle: 0, axisKm: 0 }

function _trackSig(s) {
  const g = s.gpxPoints || []
  const segs = s.segments || []
  let a = 0
  let d = 0
  segs.forEach((x) => { a += Number(x.ascent) || 0; d += Number(x.descent) || 0 })
  const last = g.length ? g[g.length - 1] : null
  const mid = g.length ? g[Math.floor(g.length / 2)] : null
  return [
    g.length,
    last ? Math.round(Number(last.km) || 0) : -1,
    last ? Math.round(Number(last.ele) || 0) : -1,
    last ? Math.round(Number(last.x) || 0) : -1,
    last ? Math.round(Number(last.y) || 0) : -1,
    mid ? Math.round(Number(mid.ele) || 0) : -1,
    segs.length, Math.round(a), Math.round(d),
    Math.round(Number((s.env || {}).altitudeM) || 0),
  ].join('|')
}

function _profPoints(s) {
  const gpx = (s.gpxPoints || [])
    .filter((p) => p && isFinite(Number(p.km)) && isFinite(Number(p.ele)))
    .map((p) => ({ km: Number(p.km), ele: Number(p.ele) }))
    .sort((a, b) => a.km - b.km)
  if (gpx.length >= 2 && gpx[gpx.length - 1].km > 0) return { pts: gpx, axisKm: gpx[gpx.length - 1].km, src: 'gpx' }

  const segs = (s.segments || []).filter((x) => x && Number(x.distance) > 0)
  if (!segs.length) return null
  const base = Number((s.env || {}).altitudeM) || 500
  let cur = base
  let km = 0
  const out = [{ km: 0, ele: base }]
  segs.forEach((sg) => {
    const d = Number(sg.distance) || 0
    const up = Number(sg.ascent) || 0
    const down = Number(sg.descent) || 0
    for (let i = 1; i <= 10; i++) {
      const t = i / 10
      const ele = t <= 0.6 ? cur + up * (t / 0.6) : cur + up - down * ((t - 0.6) / 0.4)
      out.push({ km: km + d * t, ele })
    }
    km += d
    cur = cur + up - down
  })
  return { pts: out, axisKm: km, src: 'segment' }
}

function _trackPoints(s) {
  const gpx = (s.gpxPoints || [])
    .filter((p) => p && isFinite(Number(p.km)) && isFinite(Number(p.ele)))
    .map((p) => {
      const o = { km: Number(p.km), ele: Number(p.ele) }
      if (isFinite(Number(p.x)) && isFinite(Number(p.y))) { o.x = Number(p.x); o.y = Number(p.y) }
      return o
    })
    .sort((a, b) => a.km - b.km)
  if (gpx.length >= 2 && gpx[gpx.length - 1].km > 0) return gpx
  const dense = _profPoints(s)
  if (!dense) return []
  return dense.pts.map((p) => ({ km: p.km, ele: p.ele }))
}

/** 点集只在路线变化时重建（几何签名比对），里程变化只改一个数字 */
function _trackPatch(s, doneKm) {
  const g = gpsTrack.value
  const gpsN = g && g.points.length >= 2 ? g.points.length : 0
  // 定位轨迹会一直长（每来一个点就多一段），所以点数 + updatedAt 一起进签名，
  // 否则走了一整天，画布上还是刚开定位时那一段
  const sig = _trackSig(s) + '|gps:' + gpsN + ':' + (gpsN ? g.updatedAt : '')
  rt.t3dKm = Math.round(Number(doneKm) * 10) / 10
  rt.t3dExact = s.doneKmManual != null
  if (t3dCache.sig !== sig) {
    // 有定位记录就画「真实走过的路」——比计划轨迹更贴近「我现在到底在哪」，
    // 而且它是按 GPS 里程铺开的，当前位置光标落在上面才有意义。
    let pts = []
    if (gpsN) {
      const built = GEO.toCurtain(g, { baseEle: Number((s.env || {}).altitudeM) || 0 })
      if (built && built.pts.length >= 2) pts = built.pts
    }
    const fromGps = pts.length >= 2
    if (!fromGps) pts = _trackPoints(s)
    t3dCache.pts = pts
    t3dCache.sig = sig
    let mn = Infinity
    let mx = -Infinity
    t3dCache.pts.forEach((p) => {
      if (p.ele < mn) mn = p.ele
      if (p.ele > mx) mx = p.ele
    })
    t3dCache.minEle = t3dCache.pts.length ? Math.round(mn) : 0
    t3dCache.maxEle = t3dCache.pts.length ? Math.round(mx) : 0
    t3dCache.axisKm = t3dCache.pts.length ? Math.round(t3dCache.pts[t3dCache.pts.length - 1].km * 10) / 10 : 0
    rt.t3dPoints = t3dCache.pts
    rt.t3dMinEle = t3dCache.minEle
    rt.t3dMaxEle = t3dCache.maxEle
    rt.t3dAxisKm = t3dCache.axisKm
    rt.t3dSource = fromGps ? 'gps' : 'plan'
  }
}

/* ================= 物资分流（兼容历史数据） ================= */
function _migrateSupplies(s) {
  if (!Array.isArray(s.supplies)) s.supplies = []
  if (!Array.isArray(s.carries)) s.carries = []
  const edibles = []
  const carries = s.carries.slice()
  s.supplies.forEach((row) => {
    if (!row || !row.key) return
    const info = P.resolveSupply(row.key)
    if (info && P.supplyEdible(info)) {
      if (!info.synthetic && info.key) row.key = info.key
      const dup = edibles.find((e) => e.key === row.key)
      if (dup) {
        dup.qty = (Number(dup.qty) || 0) + (Number(row.qty) || 0)
        dup.used = (Number(dup.used) || 0) + (Number(row.used) || 0)
        if (dup.used > dup.qty) dup.used = dup.qty
      } else edibles.push(row)
      return
    }
    const exist = carries.find((c) => c.key === row.key)
    if (exist) exist.qty = (Number(exist.qty) || 0) + (Number(row.qty) || 1)
    else carries.push({
      key: row.key, name: row.name || row.key,
      qty: Number(row.qty) || 1, used: 0,
      weightG: Number(row.weightG) || 0, volumeL: Number(row.volumeL) || 0,
    })
  })
  s.supplies = edibles
  s.carries = carries
  return s
}

function _suppliesWeightKg(s) {
  if (!s) return 0
  return P.packState({ items: s.supplies || [], capacityL: 0, bodyWeightKg: s.bodyWeightKg || 0 }).totalWeightKg || 0
}

/* ================= 核心重算 ================= */
function recompute() {
  const s = session.value
  if (!s) return
  _migrateSupplies(s)

  const movingMs = _movingMs(s)
  const movingHours = Math.max(0, movingMs / 3600000)
  const pausedMs = _pausedMs(s)

  /* 实时负重 = 基础装备 + 随身 + 剩余补给 */
  let baseKg = Number(s.packBaseKg)
  if (!isFinite(baseKg) || baseKg < 0) baseKg = 0
  const supplyPs = P.packState({ items: s.supplies || [], capacityL: 0, bodyWeightKg: s.bodyWeightKg })
  const carryPs = P.packState({ items: s.carries || [], capacityL: 0, bodyWeightKg: s.bodyWeightKg })
  if (!(baseKg > 0) && Number(s.packKg) > 0) {
    baseKg = Math.max(0, Number(s.packKg) - supplyPs.remainWeightKg - carryPs.totalWeightKg)
  }
  let livePackKg = Math.round((baseKg + carryPs.totalWeightKg + supplyPs.remainWeightKg) * 10) / 10
  if (livePackKg < 0) livePackKg = 0
  s.packKg = livePackKg
  s.packLiveKg = livePackKg
  s.packBaseKg = baseKg
  const pack = supplyPs
  pack.carryWeightKg = carryPs.totalWeightKg

  const envObj = s.env || { tempC: 20, humidity: 55, altitudeM: 0, terrainKey: 'dirt' }

  /* 出发即锁定的每小时速率 */
  let rates = s.rates
  if (!rates || !rates.kcalPerHour) {
    rates = P.lockRates({
      bodyWeightKg: s.bodyWeightKg,
      packKg: livePackKg,
      activityType: s.activityType,
      speedKmh: Number(s.planSpeedKmh) || 0,
      ascentPerKm: Number(s.plannedDistanceKm) > 0 ? (Number(s.plannedAscentM) || 0) / Number(s.plannedDistanceKm) : 0,
      hot: s.hot,
      tempC: envObj.tempC,
    })
    s.rates = rates
  }

  /* 里程 → 分段判定 → 累计消耗 */
  const rcRes = P.routeConsumption({
    segments: s.segments || [],
    gpxPoints: s.gpxPoints || [],
    doneKm: s.doneKmManual == null ? 0 : Number(s.doneKmManual),
    movingHours,
    planHours: s.planHours,
    bodyWeightKg: s.bodyWeightKg,
    packKg: livePackKg,
    activityType: s.activityType,
    speedKmh: Number(s.planSpeedKmh) || 0,
    hot: s.hot,
    tempC: envObj.tempC,
  })
  s.ascentDoneM = rcRes.doneAscentM
  s.distanceDoneKm = rcRes.doneKm

  const intake = s.intake || { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 }
  const burnObj = {
    totalKcal: rcRes.kcal, flatKcal: rcRes.flatKcal, climbKcal: rcRes.climbKcal,
    perHourKcal: rcRes.kcalPerHour, metEff: rates.metEff,
  }
  const fluidObj = {
    totalMl: rcRes.waterMl,
    perHourMl: Math.round((rcRes.sweatRateLh || 0) * 1000),
    sweatRateLh: rcRes.sweatRateLh,
  }
  const balanceKcal = (Number(intake.kcal) || 0) - rcRes.kcal
  const balanceWater = (Number(intake.waterMl) || 0) - rcRes.waterMl
  const bodyDropPct = balanceWater < 0 ? ((-balanceWater / 1000) / (s.bodyWeightKg || 65)) * 100 : 0
  const bodyObj = {
    hours: Math.round(movingHours * 100) / 100,
    burn: burnObj,
    fluid: fluidObj,
    intake: {
      kcal: Number(intake.kcal) || 0, carbG: Number(intake.carbG) || 0,
      waterMl: Number(intake.waterMl) || 0, sodiumMg: Number(intake.sodiumMg) || 0,
    },
    balanceKcal: Math.round(balanceKcal),
    balanceKj: P.kcalToKj(balanceKcal),
    fluidBalanceMl: Math.round(balanceWater),
    bodyDropPct: Math.round(bodyDropPct * 10) / 10,
    sodiumTargetMg: rcRes.sodiumMg,
    sodiumGapMg: Math.round(rcRes.sodiumMg - (Number(intake.sodiumMg) || 0)),
    kcalStatus: balanceKcal >= 0 ? '热量盈余' : balanceKcal > -800 ? '轻度亏空' : '严重亏空，需立即补给',
    fluidStatus: bodyDropPct > 4 ? '脱水风险高' : bodyDropPct > 2 ? '轻度脱水' : '水分平衡良好',
    note: '水分以「体重下降不超过 2%」为安全线；热量亏空每小时建议不超过 400 kcal',
  }

  /* 体能登记 / 摄氧量 / 综合建议 */
  const physioList = call(PHYSIO.physioList, [], s.id || s.startedAt) || []
  const latestPhysio = physioList[0]
  const vo2 = latestPhysio && latestPhysio.heartRate > 0
    ? call(PHYSIO.calcVO2, null, { heartRate: latestPhysio.heartRate, age: 30, weightKg: s.bodyWeightKg })
    : null

  /* 远征引擎：起点用有效行进时长伪装，暂停自动冻结 */
  const profile = call(BODY.loadProfile, null) || {}
  const fakeStart = new Date(Date.now() - movingMs).toISOString()
  const liveStatus = call(E.liveStatus, null, {
    session: {
      activityType: s.activityType,
      startedAt: fakeStart,
      planHours: s.planHours,
      bodyWeightKg: s.bodyWeightKg,
      packKg: livePackKg,
      ascentDoneM: rcRes.doneAscentM,
      distanceDoneKm: rcRes.doneKm,
      terrainKey: envObj.terrainKey,
      hasPoles: s.hasPoles,
      intake,
      lastHeartRate: physioList[0] ? physioList[0].heartRate : 0,
    },
    weather: { tempC: envObj.tempC, humidity: envObj.humidity, altitudeM: envObj.altitudeM },
    profile: { age: profile.age || 30, restingHR: profile.restingHR || 60 },
  }) || { advice: [], nextHour: { carbG: 0, waterMl: 0, sodiumMg: 0 }, status: { waterLevel: 'ok', kcalLevel: 'ok' }, load: { pctOfBody: 0, color: 'var(--accent)' }, balance: { waterMl: 0, kcal: 0 } }
  const combined = call(PHYSIO.physioAdvice, { advice: [] }, {
    intake: s.intake,
    burn: { totalKcal: rcRes.kcal },
    fluid: { totalMl: rcRes.waterMl, sweatRateLh: rcRes.sweatRateLh },
    vo2: vo2 || { intensity: 0 },
    elapsedHours: movingHours,
  })

  /* 补给单独立核算 */
  const capL = Number(s.capacityL) || 65
  const report = P.analyzeSupplyList({
    items: s.supplies || [],
    extraItems: s.carries || [],
    capacityL: capL,
    basePackKg: baseKg,
    bodyWeightKg: s.bodyWeightKg,
    planHours: s.planHours,
    activityType: s.activityType,
    ascentM: rcRes.doneAscentM,
    hot: s.hot,
  })

  /* 条目视图 */
  const suppliesView = (s.supplies || []).map((row) => {
    const it = P.makeSupplyItem(row)
    if (!it) return null
    const wG = it.weightG
    const vL = it.volumeL
    return {
      key: it.key, qty: it.qty, used: Math.min(it.used, it.qty), unit: it.unit,
      _name: it.name,
      _meta: [it.spec || '', it.kcal > 0 ? it.kcal + ' kcal' : '', wG > 0 ? wG + ' g' : '', vL > 0 ? vL + ' L' : ''].filter(Boolean).join(' · '),
    }
  }).filter(Boolean)

  const carriesViewArr = (s.carries || []).map((row) => {
    const sb = P.resolveSupply(row.key) || {}
    const wG = Number(row.weightG) || sb.weightG || 0
    const qty = Number(row.qty) || 1
    return Object.assign({}, row, {
      _name: sb.name || row.name || row.key,
      _weightLabel: wG > 0 ? Math.round(wG * qty) + ' g' : '未计重',
    })
  })

  /* 进度与环状图 */
  const planHours = Number(s.planHours) || 1
  const progPct = rcRes.totalKm > 0
    ? Math.min(100, Math.round(rcRes.progressPct))
    : Math.min(100, Math.round((movingHours / planHours) * 100))
  const ringOf = (p, color) => {
    const v = Math.max(0, Math.min(100, Math.round(p || 0)))
    return `conic-gradient(${color} 0 ${v}%, rgba(127,127,127,0.18) ${v}% 100%)`
  }
  const planKcal = Math.max(1, Math.round((rates.kcalPerHour || 0) * planHours))
  const planWater = Math.max(1, Math.round((rates.waterMlPerHour || 0) * planHours))
  const kcalPctV = Math.min(100, Math.round((rcRes.kcal / planKcal) * 100))
  const waterPctV = Math.min(100, Math.round((rcRes.waterMl / planWater) * 100))
  const supplyPctV = report.energy.totalKcal > 0 ? Math.min(100, Math.round((report.energy.remainKcal / report.energy.totalKcal) * 100)) : 0
  const volPctV = Math.min(100, Math.round(report.volume.usedPct))

  /* ---- 写入视图 ---- */
  rt.movingLabel = _fmtDuration(movingMs)
  rt.pausedLabel = _fmtDuration(pausedMs)
  rt.paused = !!s.paused
  rt.doneKmInput = s.doneKmManual == null ? '' : String(s.doneKmManual)
  rt.progressAuto = s.doneKmManual == null
  rt.burn = burnObj
  rt.fluid = fluidObj
  rt.body = bodyObj
  rt.rc = rcRes
  rt.rates = rates
  rt.segCount = (rcRes.segments || []).length
  rt.ringPct = progPct
  rt.activeSupplies = suppliesView
  rt.carriesView = carriesViewArr
  rt.supplyReport = report
  rt.carryKg = report.load.carryKg
  rt.packCapL = capL
  rt.capPct = volPctV
  rt.packBaseKg = baseKg
  rt.packLiveKg = livePackKg
  rt.packSupplyKg = pack.remainWeightKg
  rt.packConsumedKg = pack.consumedWeightKg
  rt.ascentDone = rcRes.doneAscentM
  rt.distDone = rcRes.doneKm
  rt.trackImport = s.trackImport || null
  rt.kcalPct = kcalPctV
  rt.waterPct = waterPctV
  rt.supplyPct = supplyPctV
  rt.volPct = volPctV
  rt.ringKcalStyle = ringOf(kcalPctV, '#FF6B00')
  rt.ringWaterStyle = ringOf(waterPctV, '#38BDF8')
  rt.ringSupplyStyle = ringOf(supplyPctV, '#FFB020')
  rt.ringPackStyle = ringOf(volPctV, '#A78BFA')
  rt.combinedAdvice = combined.advice || []
  rt.physioHistory = physioList.slice(0, 5)
  rt.live = liveStatus
  rt.env = envObj
  rt.envTerrainName = (E.TERRAIN_NAMES && E.TERRAIN_NAMES[envObj.terrainKey]) || envObj.terrainKey
  _trackPatch(s, rcRes.doneKm)
}

/* ================= 时钟 ================= */
let tickTimer = 0
function startTick() {
  if (tickTimer) clearInterval(tickTimer)
  tickTimer = setInterval(() => recompute(), 30 * 1000)
  recompute()
}
function stopTick() {
  if (tickTimer) { clearInterval(tickTimer); tickTimer = 0 }
}

/* ================= 开始活动 ================= */
function openSetup() { showSetup.value = true }

function startActivity() {
  const opt = ACTIVITY_OPTIONS[Number(form.activityIndex)] || ACTIVITY_OPTIONS[0]
  const bw = Number(form.bodyWeight) || 65
  const pk = Number(form.packKg) || 0
  const planHours = Number(form.planHours) || 8
  const ascent = Number(form.ascentM) || 0
  const s = {
    activityType: opt.key,
    name: opt.name,
    icon: opt.icon,
    startedAt: new Date().toISOString(),
    planHours,
    plannedAscentM: ascent,
    hot: !!form.hot,
    bodyWeightKg: bw,
    packKg: pk,
    capacityL: Number(form.capacityL) || 65,
    hasPoles: !!form.hasPoles,
    env: {
      tempC: Number(form.tempC) || 20,
      humidity: Number(form.humidity) || 55,
      altitudeM: Number(form.altitudeM) || 0,
      terrainKey: TERRAIN_KEYS[Number(form.terrainIndex) || 0] || 'dirt',
    },
    ascentDoneM: 0,
    distanceDoneKm: 0,
    plannedDistanceKm: 0,
    manualCalib: false,
    segments: [],
    planSpeedKmh: 0,
    movingMs: 0,
    pausedMs: 0,
    paused: false,
    pauseStartedAt: null,
    lastResumeAt: new Date().toISOString(),
    doneKmManual: null,
    rates: null,
    intake: { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 },
    supplies: JSON.parse(JSON.stringify([
      { key: 'snickers', qty: 6, used: 0 },
      { key: 'gel', qty: 6, used: 0 },
      { key: 'water500', qty: 2, used: 0 },
      { key: 'water1000', qty: 1, used: 0 },
      { key: 'electrolyte', qty: 1, used: 0 },
      { key: 'saltcap', qty: 12, used: 0 },
    ])),
    carries: [],
  }
  s.packBaseKg = 0
  s.packBaseKg = Math.max(0, Math.round((pk - _suppliesWeightKg(s)) * 10) / 10)
  saveSession(s)
  try {
    wx.setStorageSync('settings', Object.assign(wx.getStorageSync('settings') || {}, { bodyWeightKg: bw }))
  } catch (e) {}
  session.value = s
  phase.value = 'running'
  showSetup.value = false

  // 新行程开始 = 上一条定位轨迹的历史使命结束：留着它会让「用作实测里程」
  // 把上一趟的总里程灌进这一趟。清掉，然后直接把定位打开。
  stopGps(true)
  GEO.clearTrack()
  gpsTrack.value = null
  gps.km = 0
  gps.ascent = 0
  gps.hasEle = false
  gps.pts = 0
  gps.lat = 0
  gps.lon = 0
  gps.ele = null
  gps.acc = 0
  sosPos.value = null
  gpsMsg.value = ''
  gpsAuto.value = true

  startTick()
  toast('活动已开始', 'success')
  // 出发即开定位：这是「按 GPS 算里程」能成立的前提，晚开一步就少一段路
  startGps()
}

/* ================= 暂停 / 继续 ================= */
function togglePause() {
  const s = session.value
  if (!s) return
  if (s.paused) {
    s.movingMs = _settleMoving(s)
    const t0 = new Date(s.pauseStartedAt || Date.now()).getTime()
    s.pausedMs = (Number(s.pausedMs) || 0) + Math.max(0, Date.now() - t0)
    s.pauseStartedAt = null
    s.paused = false
    s.lastResumeAt = new Date().toISOString()
    toast('已继续 · 恢复计时', 'success', 1200)
  } else {
    s.movingMs = _settleMoving(s)
    s.paused = true
    s.pauseStartedAt = new Date().toISOString()
    toast('已暂停 · 计时与消耗冻结', 'none', 1600)
  }
  saveSession(s)
  recompute()
}

/* ================= 里程校准 ================= */
function onDoneKm(e) {
  const s = session.value
  if (!s) return
  const raw = String(e.target.value == null ? '' : e.target.value).trim()
  s.doneKmManual = raw === '' ? null : Math.max(0, Number(raw) || 0)
  if (!isFinite(s.doneKmManual)) s.doneKmManual = null
  saveSession(s)
  rt.doneKmInput = raw
  // 手填即视为「我更信自己」，把自动跟随关掉 —— 否则下一个定位点立刻把刚填的数字盖了
  if (gpsOn.value && gpsAuto.value) {
    gpsAuto.value = false
    gpsMsg.value = '已切到手填里程。定位仍在记录，只是不再改写上面的数字；要交回去点「用作实测里程」。'
  }
  recompute()
}
function clearDoneKm() {
  const s = session.value
  if (!s) return
  s.doneKmManual = null
  saveSession(s)
  rt.doneKmInput = ''
  recompute()
  toast('已回到计划估算')
}

/* ================= GPS 定位 ================= */

/** 从本地存储把上次的轨迹与统计数据读回界面（进页面时调一次） */
function loadGpsState() {
  const t = GEO.loadTrack()
  gpsTrack.value = t
  if (!t) return
  const st = GEO.trackStats(t)
  gps.km = st.km
  gps.ascent = st.ascentM
  gps.hasEle = !!st.hasEle
  gps.pts = st.points
  const lp = GEO.lastPoint(t)
  if (lp) {
    gps.lat = lp.lat
    gps.lon = lp.lon
    gps.ele = lp.ele
    gps.acc = lp.acc
  }
}

function toggleGps() {
  if (gpsOn.value) stopGps()
  else startGps()
}

function startGps() {
  if (gpsOn.value || gpsWatchId != null) return
  if (!GEO.isSupported()) {
    gpsMsg.value = GEO.locErrorText({ code: 0 })
    toast('当前环境不支持定位', 'none', 2600)
    return
  }
  const s = session.value
  let t = gpsTrack.value
  // 上一趟的轨迹还留着（用户可以对照），这里只在完全没有时才新建一条，
  // 否则每进一次页面就清空重记，「用作实测里程」永远只有几十米
  if (!t || !Array.isArray(t.points) || !t.points.length) {
    t = GEO.createTrack(s ? s.name : 'GPS 轨迹')
  }
  gpsTrack.value = t
  gpsMsg.value = '正在搜索卫星信号…（首次锁定通常十几秒，室外开阔处更快，室内 / 峡谷里可能一直失败）'
  const id = GEO.watchPosition(onGpsPos, onGpsErr)
  if (id == null) {
    gpsMsg.value = '定位没开起来，检查一下系统里的定位权限。'
    return
  }
  gpsWatchId = id
  gpsOn.value = true
  if (s) {
    s.gpsOn = true
    saveSession(s)
  }
  try { wx.vibrateShort({ type: 'light' }) } catch (e) {}
}

function stopGps(silent) {
  if (gpsWatchId != null) GEO.clearWatch(gpsWatchId)
  gpsWatchId = null
  gpsOn.value = false
  gpsMsg.value = ''
  const s = session.value
  if (s) {
    s.gpsOn = false
    saveSession(s)
  }
  if (!silent) toast('已停止定位记录')
}

/** 定位失败：区分权限被关 / 没信号，并彻底收掉监听（不重试，重试只会一直弹同样的话） */
function onGpsErr(err) {
  gpsMsg.value = GEO.locErrorText(err)
  if (gpsWatchId != null) GEO.clearWatch(gpsWatchId)
  gpsWatchId = null
  gpsOn.value = false
  const s = session.value
  if (s) {
    s.gpsOn = false
    saveSession(s)
  }
  toast(gpsMsg.value, 'none', 3200)
}

/**
 * 收到一个定位点。
 * 注意：这里只做「记点 + 更新界面」，耗时的全量重算（消耗 / 补给 / 立体轨迹）
 * 按 8 秒或 200 米节流 —— 每来一个点就重跑一遍远征引擎，手机十几分钟就会烫。
 */
function onGpsPos(pos) {
  gps.lat = Number(pos.latitude) || 0
  gps.lon = Number(pos.longitude) || 0
  gps.ele = isFinite(Number(pos.altitude)) && Number(pos.altitude) !== 0 ? Math.round(pos.altitude) : null
  gps.acc = isFinite(Number(pos.accuracy)) ? Math.round(pos.accuracy) : 0
  sosPos.value = pos

  const t = gpsTrack.value
  if (!t) return
  const r = GEO.pushPoint(t, pos)
  if (!r.ok) {
    if (r.reason === 'low-accuracy') {
      gpsMsg.value = `信号还没锁住（精度 ±${gps.acc} m），这个点不计入里程。`
    } else if (r.reason === 'jump') {
      gpsMsg.value = '收到一个明显跳变的点，已丢弃（多发生在隧道口、刚出地铁时）。'
    } else if (r.reason === 'bad-fix') {
      gpsMsg.value = '这个点坐标无效（定位失败），已跳过。'
    } else {
      // jitter：静止抖动，属于正常现象，不打扰用户
      gpsMsg.value = ''
    }
    return
  }

  const st = GEO.trackStats(t)
  gps.km = st.km
  gps.ascent = st.ascentM
  gps.hasEle = !!st.hasEle
  gps.pts = st.points
  GEO.saveTrack(t)

  const s = session.value
  if (!s || !gpsAuto.value || !(st.km > 0)) return
  const now = Date.now()
  const drift = Math.abs(st.km - (Number(s.doneKmManual) || 0))
  if (now - gpsLastSync > 8000 || drift >= 0.2) {
    gpsLastSync = now
    s.doneKmManual = Math.round(st.km * 100) / 100
    saveSession(s)
    recompute()
  }
}

/** 手动把定位里程同步成实测里程（手填过之后想交回给定位时点它） */
function syncGpsKm() {
  const s = session.value
  if (!s) return
  if (!gpsTrack.value || !gpsTrack.value.points.length) {
    toast('还没有定位记录，先开定位', 'none', 2200)
    return
  }
  const st = GEO.trackStats(gpsTrack.value)
  if (!(st.km > 0)) {
    toast('定位里程还是 0，再走一段', 'none', 2200)
    return
  }
  gpsAuto.value = true
  gpsMsg.value = ''
  s.doneKmManual = Math.round(st.km * 100) / 100
  saveSession(s)
  recompute()
  toast(`已按定位里程 ${s.doneKmManual} km 校准`, 'success', 2000)
}

function clearGps() {
  wx.showModal({
    title: '清除定位轨迹？',
    content: '只清掉手机上记录的 GPS 轨迹和里程，行程本身、计时、消耗记录都不受影响。',
    success(r) {
      if (!r.confirm) return
      stopGps(true)
      GEO.clearTrack()
      gpsTrack.value = null
      gps.km = 0
      gps.ascent = 0
      gps.hasEle = false
      gps.pts = 0
      gps.lat = 0
      gps.lon = 0
      gps.ele = null
      gps.acc = 0
      sosPos.value = null
      gpsMsg.value = ''
      recompute()
      toast('已清除定位轨迹')
    },
  })
}

/**
 * 把当前轨迹交接给 /track3d 全屏页。
 * 走 localStorage 而不是 query：几百个点塞进 hash 会超长，也不好排查。
 * 交接顺序 = 定位实测 → 行程轨迹（导入的 GPX / 计划分段），都没有就不跳，并说清怎么办。
 */
function openTrack3D() {
  const s = session.value
  let points = []
  let srcLabel = ''
  // 轨迹来源：'gps' = 手机定位实录，'plan' = 导入 / 计划轨迹。
  // 交给 3D 页用它决定说明卡里那段话讲「定位怎么去噪」还是「这段图不对应真实地点」——
  // 光靠 srcLabel 中文串去判断太脆，加一个显式字段。
  let srcKind = 'plan'
  // 有没有真实高程。定位返回的 altitude 可能是 null（室内、纯网络定位、模拟器 geo fix 都会），
  // 这时 toScene 会用 baseEle 把轨迹填平 —— 几何上必须这么干，但界面上不能把那个 0 当海拔报出来。
  let hasEle = true
  let km = Number((rt.rc || {}).doneKm) || 0

  const t = gpsTrack.value
  if (t && t.points.length >= 2) {
    const gst = GEO.trackStats(t)
    const scene = GEO.toScene(t, { baseEle: Number((s && s.env ? s.env.altitudeM : 0)) || 0 })
    if (scene.length >= 2) {
      points = scene
      srcKind = 'gps'
      srcLabel = '手机定位记录'
      hasEle = !!gst.hasEle
      km = gst.km
    }
  }
  if (points.length < 2 && rt.t3dPoints.length >= 2) {
    points = GEO.planeToScene(rt.t3dPoints, { nominalSpeedKmh: Number(s && s.planSpeedKmh) || 4 })
    srcKind = 'plan'
    srcLabel = '行程轨迹（没有定位记录，用导入 / 计划轨迹代替）'
    // _trackPoints 只保留 km/ele 都有限的点，所以走到这里就一定有高程
    hasEle = true
  }
  if (points.length < 2) {
    toast('这条行程还没有轨迹：先开定位，或在上面导入 GPX', 'none', 2800)
    return
  }
  try {
    localStorage.setItem(
      LIVE_KEY,
      JSON.stringify({
        title: s ? `${s.name} · 进行中` : '进行中的行程',
        srcLabel,
        srcKind,
        hasEle,
        km: Math.round(km * 100) / 100,
        points: points.slice(0, 400),
      })
    )
  } catch (e) {
    toast('轨迹太大，交接失败，先用页内的小图看', 'none', 2600)
    return
  }
  router.push('/track3d?live=1')
}

/* ================= 紧急求助 ================= */

function addSosContact() {
  wx.showModal({
    title: '紧急联系人姓名',
    editable: true,
    placeholderText: '如：老王',
    success(r1) {
      if (!r1.confirm) return
      const name = String(r1.content || '').trim()
      if (!name) return
      wx.showModal({
        title: `「${name}」的手机号`,
        editable: true,
        placeholderText: '如：13800000000',
        success(r2) {
          if (!r2.confirm) return
          const out = SOS.addContact(name, r2.content)
          if (!out.ok) {
            toast(out.msg)
            return
          }
          sosContacts.value = out.list
          toast('已添加紧急联系人', 'success')
        },
      })
    },
  })
}

/** 重新取一次位置：不在记录中时用得到（比如刚到事发地才想起来发求救） */
async function refreshSosPos() {
  toast('正在取位置…', 'none', 1200)
  try {
    sosPos.value = await GEO.getPosition()
    toast('位置已更新', 'success')
  } catch (e) {
    toast(GEO.locErrorText(e), 'none', 3000)
  }
}

async function sendSos() {
  let nums = SOS.contactNumbers()
  if (!nums.length) {
    wx.showModal({
      title: '还没有紧急联系人',
      content: '求救短信需要收件人。现在添加一位？',
      confirmText: '添加',
      success(r) {
        if (r.confirm) addSosContact()
      },
    })
    return
  }
  // 不在记录中就现取一次：几分钟前的旧坐标会把救援引偏，这一步值得等
  if (!gpsOn.value) {
    try {
      sosPos.value = await GEO.getPosition({ timeout: 8000 })
    } catch (e) {
      /* 取不到就用轨迹上最后一个点；都没有的话文案里会明说「位置未知」 */
    }
  }
  nums = SOS.contactNumbers() // 万一用户在上面弹窗里刚加完
  const text = SOS.buildMessage({
    pos: currentSosPos(),
    plan: (() => {
      const s = session.value
      return s
        ? {
            name: s.name,
            km: Number(rt.rc.totalKm) || Number(s.plannedDistanceKm) || 0,
            ascentM: Number(s.plannedAscentM) || 0,
            days: SOS.planDays(s),
          }
        : null
    })(),
    people: sosPeople.value,
    note: sosNote.value,
  })
  const r = SOS.openSms(nums, text)
  if (!r.ok) {
    toast(r.msg || '没能调起短信应用，可以先「复制」再手动发', 'none', 3000)
    return
  }
  SOS.rememberCopied(text)
}

function copySos() {
  const ok = SOS.copyText(sosPreview.value)
  SOS.rememberCopied(sosPreview.value)
  toast(ok ? '求救信息已复制' : '复制失败，长按上面的文字手动选', ok ? 'success' : 'none')
}

function call110() {
  SOS.callPhone('110')
}

/* ================= 实测轨迹导入 ================= */
function onImportTrackFile() {
  try {
    wx.chooseMessageFile({
      type: 'file',
      count: 1,
      success(res) {
        const f = res.tempFiles && res.tempFiles[0]
        if (!f) { toast('未读取到文件'); return }
        let content = ''
        try {
          content = wx.getFileSystemManager().readFileSync(f.path, 'utf8')
        } catch (err) {
          toast('读取失败，试试粘贴文本', 'none', 2200)
          return
        }
        if (String(content).indexOf('<gpx') < 0) { toast('这个文件不是 GPX 格式', 'none', 2200); return }
        _applyImportedTrack(content, f.name || '轨迹.gpx')
      },
      fail(err) {
        const msg = String((err && err.errMsg) || '')
        if (msg.indexOf('cancel') >= 0) return
        wx.showModal({
          title: '没找到 GPX 文件',
          content: '选择的文件里没有 GPX 内容。\n\n请先在户外 app 里导出 .gpx 文件，再从这里选它；或者直接点「粘贴 GPX」把文件内容贴进来。',
          showCancel: false,
          confirmText: '知道了',
        })
      },
    })
  } catch (e) {
    toast('当前环境不支持选文件，请用「粘贴 GPX」')
  }
}

function onImportTrackText() {
  wx.showModal({
    title: '粘贴 GPX 文本',
    editable: true,
    placeholderText: '把 .gpx 文件内容粘贴到这里',
    success(res) {
      if (!res.confirm) return
      const content = String(res.content || '').trim()
      if (!content || content.indexOf('<gpx') < 0) { toast('未识别到 GPX 内容'); return }
      _applyImportedTrack(content, '粘贴.gpx')
    },
  })
}

function _applyImportedTrack(content, name) {
  const s = session.value
  if (!s) { toast('先开始活动再导入轨迹'); return }
  const r = call(GPX.analyze, { ok: false, error: 'parse' }, content)
  if (!r || !r.ok) { toast(call(GPX.errorText, '轨迹解析失败', r && r.error)); return }
  if (!(r.totalKm > 0)) { toast('轨迹总里程为 0，无法回填'); return }

  if (!Array.isArray(s.gpxPointsPlan)) s.gpxPointsPlan = (s.gpxPoints || []).slice()
  let planned = 0
  ;(s.segments || []).forEach((x) => { planned += Number(x.distance) || 0 })
  let target = r.totalKm
  if (planned > 0 && target > planned) target = planned

  s.gpxPoints = r.sampledPoints.slice(0, 400)
  s.doneKmManual = Math.round(target * 100) / 100
  s.trackImport = {
    fileName: String(name || '轨迹.gpx').slice(0, 80),
    pointCount: r.pointCount,
    totalKm: r.totalKm,
    ascentM: r.ascentM,
    descentM: r.descentM,
    hasEle: r.hasEle,
    importedAt: new Date().toISOString(),
  }
  saveSession(s)
  rt.doneKmInput = String(s.doneKmManual)
  recompute()
  try { wx.vibrateShort({ type: 'light' }) } catch (e) {}
  toast(`已回填实测 ${s.doneKmManual} km${r.ascentM > 0 ? ' · ↑' + r.ascentM + 'm' : ''}`, 'none', 2400)
}

function removeImportedTrack() {
  const s = session.value
  if (!s) return
  wx.showModal({
    title: '移除实测轨迹',
    content: '将还原为计划轨迹，里程退回按计划均速估算。',
    success(res) {
      if (!res.confirm) return
      if (Array.isArray(s.gpxPointsPlan)) s.gpxPoints = s.gpxPointsPlan.slice()
      delete s.gpxPointsPlan
      s.doneKmManual = null
      s.trackImport = null
      saveSession(s)
      rt.doneKmInput = ''
      recompute()
      toast('已移除，回到计划估算')
    },
  })
}

/* ================= 环境 / 体能 ================= */
function openEnv() {
  const e = rt.env
  form.tempC = String(e.tempC)
  form.humidity = String(e.humidity)
  form.altitudeM = String(e.altitudeM)
  form.terrainIndex = Math.max(0, TERRAIN_KEYS.indexOf(e.terrainKey))
  showEnv.value = true
}
function closeEnv() { showEnv.value = false }
function saveEnv() {
  const s = session.value
  const envObj = {
    tempC: Number(form.tempC) || 20,
    humidity: Number(form.humidity) || 55,
    altitudeM: Number(form.altitudeM) || 0,
    terrainKey: TERRAIN_KEYS[Number(form.terrainIndex) || 0] || 'dirt',
  }
  if (s) {
    s.env = envObj
    s.plannedAscentM = s.plannedAscentM || 0
    saveSession(s)
    recompute()
    toast('环境已更新')
  } else {
    rt.env = envObj
  }
  showEnv.value = false
}
function openPhysio() {
  const latest = rt.physioHistory[0]
  physioForm.bodyTemp = latest ? String(latest.bodyTemp) : '36.8'
  physioForm.fatigueScore = latest ? latest.fatigueScore : 5
  physioForm.feeling = latest ? latest.feeling : ''
  physioForm.note = ''
  showPhysio.value = true
}
function closePhysio() { showPhysio.value = false }
function savePhysio() {
  const s = session.value
  if (!s) { toast('活动未开始'); return }
  const r = call(PHYSIO.physioRecord, { ok: false, msg: '登记失败' }, s.id || s.startedAt, {
    heartRate: 0,
    bodyTemp: Number(physioForm.bodyTemp) || 36.8,
    fatigueScore: Number(physioForm.fatigueScore) || 5,
    feeling: physioForm.feeling,
    note: physioForm.note,
  })
  if (!r || !r.ok) { toast((r && r.msg) || '登记失败'); return }
  showPhysio.value = false
  recompute()
  toast('已记录', 'success')
}

/* ================= 补给 / 随身物资 ================= */
function consumeOne(key) {
  const s = session.value
  if (!s) return
  const row = (s.supplies || []).find((x) => x.key === key)
  if (!row) return
  if ((Number(row.used) || 0) >= (Number(row.qty) || 0)) { toast('已用完'); return }
  const r = P.eatFromSupply(row, 1)
  if (!r.ok) { toast(r.msg || '消耗失败', 'none', 2000); return }
  row.used = (Number(row.used) || 0) + 1
  s.intake.kcal += r.gain.kcal
  s.intake.carbG += r.gain.carbG
  s.intake.waterMl += r.gain.waterMl
  s.intake.sodiumMg += r.gain.sodiumMg
  saveSession(s)
  call(bizMod.syncMySupplyToTeams, null, s.intake)
  recompute()
  let extra = r.gain.waterMl ? ` · +${r.gain.waterMl}ml` : ''
  if (r.release.weightG > 0) extra += ` · 负重 −${r.release.weightG}g`
  if (r.release.volumeL > 0) extra += ` · 空间 +${r.release.volumeL}L`
  toast(`+${r.gain.kcal} kcal${extra}`, 'none', 1800)
}

function addSupplyItem() {
  const s = session.value
  if (!s) return
  const name = String(supForm.name || '').trim()
  if (!name) { toast('请输入补给名'); return }
  const qty = Math.max(1, Math.round(Number(supForm.qty) || 1))
  const item = P.makeSupplyItem({
    key: name, name, qty, used: 0,
    weightG: supForm.weightG, volumeL: supForm.volumeL, kcal: supForm.kcal,
  })
  if (!item) { toast('名称无效'); return }

  if (P.itemEdible(item)) {
    if (!Array.isArray(s.supplies)) s.supplies = []
    const exist = s.supplies.find((x) => x.key === item.key)
    if (exist) {
      exist.qty = (Number(exist.qty) || 0) + qty
      if (item.custom) {
        exist.weightG = item.weightG
        exist.volumeL = item.volumeL
        exist.kcal = item.kcal
        exist.cat = item.cat
      }
    } else {
      s.supplies.push({
        key: item.key, name: item.name, cat: item.cat, unit: item.unit,
        qty, used: 0,
        weightG: item.weightG, volumeL: item.volumeL, kcal: item.kcal,
        carbG: item.carbG, sodiumMg: item.sodiumMg, waterMl: item.waterMl,
        custom: item.custom,
      })
    }
    toast('已加入补给单', 'none', 1200)
  } else {
    if (!Array.isArray(s.carries)) s.carries = []
    const exC = s.carries.find((x) => x.key === item.key)
    if (exC) exC.qty = (Number(exC.qty) || 0) + qty
    else s.carries.push({
      key: item.key, name: item.name, qty, used: 0,
      weightG: item.weightG, volumeL: item.volumeL, cat: item.cat,
    })
    toast('已加入随身物资（不可食用）', 'none', 1500)
  }
  saveSession(s)
  supForm.name = ''
  supForm.qty = '1'
  supForm.weightG = ''
  supForm.volumeL = ''
  supForm.kcal = ''
  recompute()
}

function addCarryItem() {
  const s = session.value
  if (!s) return
  const k = String(carryKey.value || '').trim()
  const q = Math.max(1, Math.round(Number(carryQty.value) || 1))
  if (!k) { toast('请输入物资名'); return }
  const info = P.makeSupplyItem({ key: k, name: k, qty: q, used: 0 })
  if (info && P.itemEdible(info)) {
    if (!Array.isArray(s.supplies)) s.supplies = []
    const exist = s.supplies.find((x) => x.key === info.key)
    if (exist) exist.qty = (Number(exist.qty) || 0) + q
    else s.supplies.push({
      key: info.key, name: info.name, cat: info.cat, unit: info.unit,
      qty: q, used: 0,
      weightG: info.weightG, volumeL: info.volumeL, kcal: info.kcal,
      carbG: info.carbG, sodiumMg: info.sodiumMg, waterMl: info.waterMl,
      custom: info.custom,
    })
    toast(`「${k}」属补给，已加入补给单`, 'none', 2000)
  } else {
    if (!Array.isArray(s.carries)) s.carries = []
    const existC = s.carries.find((x) => x.key === k)
    if (existC) existC.qty = (Number(existC.qty) || 0) + q
    else s.carries.push({
      key: k, name: k, qty: q, used: 0,
      weightG: info ? info.weightG : 0, volumeL: info ? info.volumeL : 0,
    })
  }
  saveSession(s)
  carryKey.value = ''
  carryQty.value = '1'
  recompute()
}

function addOne(key, kind = 'supply') {
  const s = session.value
  if (!s) return
  const list = kind === 'carry' ? (s.carries || []) : (s.supplies || [])
  const row = list.find((x) => x.key === key)
  if (!row) {
    list.push({ key, qty: 1, used: 0 })
    if (kind === 'carry') s.carries = list
    else s.supplies = list
  } else {
    row.qty = (Number(row.qty) || 0) + 1
  }
  saveSession(s)
  recompute()
}

function removeOne(key, kind = 'supply') {
  const s = session.value
  if (!s) return
  if (kind === 'carry') {
    s.carries = (s.carries || []).filter((x) => x.key !== key)
  } else {
    const row = (s.supplies || []).find((x) => x.key === key)
    if (!row) return
    row.qty = Math.max(0, (Number(row.qty) || 0) - 1)
    if (row.used > row.qty) row.used = row.qty
    if (row.qty === 0) s.supplies = (s.supplies || []).filter((x) => x.key !== key)
  }
  saveSession(s)
  recompute()
}

function editCapacity() {
  const s = session.value
  if (!s) return
  wx.showModal({
    title: '背包容量（L）',
    editable: true,
    placeholderText: String(Number(s.capacityL) || 65),
    success(r) {
      if (!r.confirm) return
      const v = Number(r.content)
      if (!(v > 0)) { toast('请输入有效容量'); return }
      s.capacityL = Math.round(v * 10) / 10
      saveSession(s)
      recompute()
      toast('容量已更新')
    },
  })
}

function toggleSection(key) {
  exp[key] = !exp[key]
}

/* ================= 结束 ================= */
function stopActivity() {
  const doneKm = Number((rt.rc || {}).doneKm) || 0
  wx.showModal({
    title: '结束本次行程？',
    content: `已行进 ${doneKm} km · 用时 ${rt.movingLabel || '00:00'}\n结束后写入「我的 - 行程记录」，并把这条路线标记为已完成。`,
    confirmText: '结束',
    success(r) {
      if (!r.confirm) return
      stopTick()
      const rec = archive()
      // 归档之后才收定位：archive() 里还要读 rt.rc 和定位轨迹的统计
      stopGps(true)
      try { wx.removeStorageSync(STORAGE_KEY) } catch (e) {}
      session.value = null
      phase.value = 'idle'
      resetView()
      toast(rec && rec.planUpdated ? '已结束 · 路线已归档' : '已结束 · 记录已保存', 'success')
    },
  })
}

function resetView() {
  rt.movingLabel = '00:00'
  rt.pausedLabel = '00:00'
  rt.paused = false
  rt.doneKmInput = ''
  rt.rc = { doneKm: 0, totalKm: 0, doneAscentM: 0, doneDescentM: 0, remainAscentM: 0, cur: null, curIndex: 0, inSegKm: 0, segments: [], gpxUsed: false, gpxEle: null, doneKmSource: 'manual' }
  rt.rates = null
  rt.ringPct = 0
  rt.activeSupplies = []
  rt.carriesView = []
  rt.physioHistory = []
  rt.combinedAdvice = []
  rt.trackImport = null
  rt.t3dPoints = []
  rt.t3dSource = 'plan'
  gpsMsg.value = ''
  gpsAuto.value = true
  t3dCache = { sig: null, pts: [], minEle: 0, maxEle: 0, axisKm: 0 }
}

/**
 * 归档 —— 一次写两处：
 *   1) plan.actual + status="done"：回写路线（「我的 - 已完成」的数据来源）
 *   2) activity_history：活动流水（自由活动没有 planId，只能靠这里留档）
 */
function archive() {
  const s = session.value
  if (!s) return { ok: false, planUpdated: false }
  const gst = gpsTrack.value && gpsTrack.value.points.length >= 2
    ? GEO.trackStats(gpsTrack.value)
    : null
  const actual = {
    km: Number(rt.rc.doneKm) || 0,
    ascentM: Number(rt.rc.doneAscentM) || 0,
    descentM: Number(rt.rc.doneDescentM) || 0,
    movingMs: Number(s.movingMs) || 0,
    pausedMs: _pausedMs(s),
    kcal: Number(rt.burn.totalKcal) || 0,
    waterMl: Number(rt.fluid.totalMl) || 0,
    suppliesEaten: (s.supplies || []).reduce((n, it) => n + (Number(it.used) || 0), 0),
    // 里程的来源要写清楚：GPS 记的、导入 GPX 回填的、还是手填的 ——
    // 三者精度差一个量级，归档时不注明，以后回看这份记录会误判可信度
    doneKmSource: gst ? 'gps' : (s.trackImport ? 'track' : (rt.rc.doneKmSource || 'manual')),
    gpsKm: gst ? gst.km : 0,
    // 没有高程就存 null：存 0 会让以后回看这份记录时以为「这条路线没爬升」
    gpsAscentM: gst && gst.hasEle ? gst.ascentM : null,
    gpsPoints: gst ? gst.points : 0,
    trackImported: s.trackImport
      ? { fileName: s.trackImport.fileName, pointCount: s.trackImport.pointCount, totalKm: s.trackImport.totalKm }
      : null,
    endedAt: new Date().toISOString(),
  }
  s.endedAt = actual.endedAt
  s.actual = actual

  let planUpdated = false
  try {
    if (s.planId) {
      const r = call(planMod.planUpdate, null, s.planId, { status: 'done', actual })
      planUpdated = !!(r && r.ok)
    }
  } catch (e) {}

  try {
    let list = wx.getStorageSync('activity_history') || []
    if (!Array.isArray(list)) list = []
    list = list.filter((x) => {
      if (!x) return false
      if (s.planId) return x.planId !== s.planId
      return x.id !== s.id
    })
    list.unshift(slim(s))
    wx.setStorageSync('activity_history', list.slice(0, 50))
  } catch (e) {}

  return { ok: true, planUpdated }
}

function slim(s) {
  return {
    id: s.id || 'act_' + Date.now(),
    planId: s.planId || null,
    name: s.name || '自由活动',
    activityType: s.activityType,
    icon: s.icon,
    route: s.route || '',
    difficulty: s.difficulty,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    actual: s.actual,
    bodyWeightKg: s.bodyWeightKg,
    packKg: s.packKg,
    supplies: (s.supplies || []).map((it) => ({ key: it.key, name: it.name, unit: it.unit, qty: it.qty, used: it.used })),
  }
}

/* ================= 生命周期 ================= */
function applySession(s) {
  session.value = s
  phase.value = 'running'
  recompute()
  startTick()
}

/** 回到前台：停留较久时问这段时间算不算行进 */
function settleBackgroundGap() {
  const s = session.value
  if (!s || !s.bgAt) return
  const gapMs = Date.now() - new Date(s.bgAt).getTime()
  delete s.bgAt
  saveSession(s)
  if (!(gapMs > 90000) || s.paused) return
  const mins = Math.round(gapMs / 60000)
  setTimeout(() => {
    wx.showModal({
      title: `离开 ${mins} 分钟`,
      content: `这段时间按「行进中」计入消耗吗？\n「确定」数据不变；「取消」会把这 ${mins} 分钟转为暂停，热量与失水相应扣回。`,
      confirmText: '照常计入',
      cancelText: '不计入',
      success(r) {
        if (r.confirm) return
        const liveS = session.value
        if (!liveS) return
        const ms = _movingMs(liveS)
        liveS.movingMs = Math.max(0, Math.round((ms - gapMs) / 1000) * 1000)
        liveS.pausedMs = (Number(liveS.pausedMs) || 0) + gapMs
        liveS.lastResumeAt = new Date().toISOString()
        saveSession(liveS)
        recompute()
        toast('已转为暂停 · 消耗已扣回')
      },
    })
  }, 60)
}

function onVisibility() {
  const s = session.value
  if (document.hidden) {
    if (s && !s.paused) {
      s.bgAt = new Date().toISOString()
      saveSession(s)
    }
    stopTick()
  } else if (phase.value === 'running') {
    startTick()
    settleBackgroundGap()
  }
}

onMounted(() => {
  mark('activity')
  try {
    rt.t3dTheme = document.documentElement.getAttribute('data-theme') || ''
    rt.t3dTheme = String(rt.t3dTheme).indexOf('night') === 0 ? 'dark' : 'light'
  } catch (e) { rt.t3dTheme = 'light' }

  let settings = {}
  try { settings = wx.getStorageSync('settings') || {} } catch (e) {}
  const me = call(bizMod.currentUser, null)
  if (me) userName.value = me.nickname || me.username || '山友'
  form.bodyWeight = String(settings.bodyWeightKg || (me && me.weightKg) || 65)
  const pk = Number(wx.getStorageSync('pack-kg') || 0)
  if (pk > 0) form.packKg = String(pk)

  // 定位轨迹单独存在自己的键里，要先读回界面再算 —— applySession 里会跑一次
  // recompute()，而它决定立体轨迹画「定位实测」还是「计划轨迹」，顺序不能反
  loadGpsState()
  const s = readSession()
  if (s) applySession(s)
  // 上次开着定位时自动续上：中途去看了 3D 页 / 切了下后台都会解绑监听，
  // 不自动接回来，「实时里程」就断在半路了
  if (s && s.gpsOn) startGps()
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  stopTick()
  document.removeEventListener('visibilitychange', onVisibility)
  // 只解绑监听，刻意不走 stopGps()：那个会把 session 里的 gpsOn 置 false，
  // 下次回到本页就不会自动接上了。这里保留标记，回来即续记。
  if (gpsWatchId != null) {
    GEO.clearWatch(gpsWatchId)
    gpsWatchId = null
  }
  gpsOn.value = false
})
</script>

<style scoped>
.act-page {
  padding: calc(8px + var(--safe-t)) 0 calc(40px + var(--safe-b));
  min-height: 100vh;
}
.act-page .pghd { padding: 0 16px; }

/* ---------- 未开始 ---------- */
.idle-wrap { padding: 20px 16px 20px; }
.idle-greet { font-size: 16px; font-weight: 600; color: var(--txt-1); margin-bottom: 6px; }
.idle-title { font-size: 28px; font-weight: 700; line-height: 1.25; color: var(--txt-1); margin-bottom: 20px; letter-spacing: -0.5px; }

.idle-tile { position: relative; border-radius: 16px; padding: 20px 18px; margin-bottom: 12px; color: #fff; overflow: hidden; transition: transform 0.18s; }
.idle-tile:active { transform: scale(0.97); }
.tile-orange { background: linear-gradient(135deg, #ff6b35, #e85a26); }
.tile-emergency { background: linear-gradient(135deg, #1f8a4d, #3fc970); color: #fff; }
.tile-handbook { background: linear-gradient(135deg, #3fc970, #1f8a4d); color: #0f3d24; }
.it-cap { font-size: 12px; letter-spacing: 3px; font-weight: 700; opacity: 0.85; margin-bottom: 6px; }
.it-title { font-size: 28px; font-weight: 800; margin-bottom: 4px; letter-spacing: -0.5px; }
.it-sub { font-size: 13px; opacity: 0.85; font-weight: 500; }
.it-play { position: absolute; right: 16px; bottom: 18px; width: 48px; height: 48px; border-radius: 50%; background: rgba(255, 255, 255, 0.18); display: flex; align-items: center; justify-content: center; font-size: 24px; }

.idle-grid { display: flex; gap: 10px; margin-bottom: 20px; }
.ig-cell { flex: 1; border-radius: 14px; padding: 16px 14px; color: #fff; min-height: 90px; display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.18s; }
.ig-cell:active { transform: scale(0.97); }
.ig-cap { font-size: 12px; letter-spacing: 3px; font-weight: 700; opacity: 0.85; }
.ig-t { font-size: 17px; font-weight: 700; line-height: 1.2; }

.idle-foot .li { font-size: 13px; color: var(--txt-2); line-height: 2; }

/* ---------- 进行中：slim 顶栏 ---------- */
.slim-bar { display: flex; align-items: center; justify-content: space-between; padding: 4px 16px 2px; }
.slim-bar .l { display: flex; align-items: center; gap: 8px; min-width: 0; }
.slim-back { font-size: 20px; color: var(--txt-2); margin-right: 2px; }
.nm { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 42vw; }
.dot-live { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); flex: none; }
.dot-pause { background: var(--warn) !important; box-shadow: 0 0 0 4px color-mix(in srgb, var(--warn) 20%, transparent); }
.st-tag { margin-left: 4px; padding: 2px 8px; border-radius: 999px; font-size: 12px; flex: none; }
.st-move { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
.st-pause { background: color-mix(in srgb, var(--warn) 18%, transparent); color: var(--warn); }
.slim-bar .r { font-size: 15px; font-weight: 700; }

/* ---------- 暂停按钮 ---------- */
.pause-btn { margin: 8px 16px 4px; padding: 13px 16px; border-radius: 11px; background: var(--danger); color: #fff; display: flex; align-items: center; gap: 10px; box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18); transition: transform 0.14s; }
.pause-btn:active { transform: scale(0.98); opacity: 0.92; }
.pause-btn.is-paused { background: var(--accent); color: var(--accent-ink); }
.pb-icon { width: 32px; height: 32px; border-radius: 50%; background: rgba(255, 255, 255, 0.18); display: flex; align-items: center; justify-content: center; font-size: 14px; flex: none; }
.pb-col { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.pb-txt { font-size: 16px; font-weight: 700; letter-spacing: 0.5px; }
.pb-sub { font-size: 12px; opacity: 0.82; margin-top: 2px; }

.hero-meta { padding: 2px 16px 0; display: flex; flex-direction: column; gap: 3px; }
.hero-meta .t-mute { line-height: 1.5; }
.t-mute { font-size: 12px; color: var(--txt-3); }
.t-mono { font-variant-numeric: tabular-nums; }
.t-cap { font-size: 14px; font-weight: 600; }
.t-label { font-size: 13px; font-weight: 700; color: var(--txt-1); }
.right { text-align: right; }
.gap { gap: 7px; }
.mt { margin-top: 12px; }
.mb-tight { margin-bottom: 6px; }

/* ---------- 通用容器 ---------- */
.surface { margin: 8px 16px 0; padding: 13px 14px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); }
.sec-hd { padding: 2px 0; }
.small { font-size: 12px; color: var(--txt-3); line-height: 1.6; }
.input { border: 1px solid var(--line); background: var(--card-2); border-radius: 8px; padding: 9px 12px; color: var(--txt-1); font-size: 15px; font-family: inherit; min-width: 0; }
.input:focus { outline: none; border-color: var(--accent); }
.w60 { width: 60px; }
.w65 { width: 66px; }
.textarea { background: var(--card-2); border: 1px solid var(--line); border-radius: 8px; padding: 9px 12px; color: var(--txt-1); font-size: 15px; width: 100%; min-height: 80px; font-family: inherit; resize: vertical; }
.slider { width: 100%; accent-color: var(--accent); }
.slider-val { text-align: center; font-size: 17px; font-weight: 700; color: var(--accent); }

/* 药丸 */
.pill { display: inline-flex; align-items: center; justify-content: center; border-radius: 999px; padding: 5px 12px; font-size: 13px; background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1); }
.pill.sm { padding: 3px 10px; font-size: 12px; }
.pill.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 600; }
.pill.accent { background: var(--accent-soft); border-color: transparent; color: var(--accent); font-weight: 600; }
.pill.ghost { background: transparent; }
.pill.block { width: 100%; margin-top: 7px; padding: 9px 0; }
.pill.inline { margin: 4px 0 8px; }
.pill.center { text-align: center; }
.pill.end-btn { margin-top: 14px; width: 100%; padding: 11px 0; color: var(--danger); border-color: var(--danger); background: transparent; font-weight: 600; }
.pill:active { opacity: 0.8; transform: scale(0.97); }

/* meter */
.meter { height: 8px; border-radius: 999px; background: var(--card-2); overflow: hidden; }
.meter-fill { height: 100%; border-radius: 999px; background: var(--accent); transition: width 0.3s; }
.meter-fill.ok { background: var(--accent-2); }
.meter-line { display: grid; grid-template-columns: 48px 1fr 66px; align-items: center; gap: 8px; }
.meter-line .ml-k { font-size: 12px; color: var(--txt-3); }
.meter-line .ml-v { font-size: 13px; font-weight: 500; color: var(--txt-1); text-align: right; }
.meter-block { display: flex; flex-direction: column; gap: 11px; }

/* ---------- GPX 立体轨迹 ---------- */
.gpx-card { margin-top: 10px; }
.gc-hd { display: flex; align-items: center; justify-content: space-between; }
.gc-hd-r { font-size: 12px; color: var(--txt-3); }
.g3 { margin-top: 9px; border-radius: 9px; background: linear-gradient(to bottom, rgba(127, 127, 127, 0.1), rgba(127, 127, 127, 0.02)); overflow: hidden; padding: 3px 0 1px; }
.g3-axis { display: flex; align-items: center; justify-content: space-between; margin-top: 5px; padding: 0 6px; }
.g3-ax { font-size: 12px; color: var(--txt-3); }
.gc-readout { display: flex; gap: 5px; margin-top: 8px; }
.gcr-cell { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; padding: 7px 2px; border-radius: 7px; background: var(--card-2); }
.gcr-k { font-size: 12px; color: var(--txt-3); }
.gcr-v { font-size: 15px; font-weight: 700; color: var(--txt-1); margin-top: 3px; }
.gcr-u { font-size: 12px; color: var(--txt-3); }
.gc-empty { margin-top: 7px; font-size: 12px; color: var(--txt-3); line-height: 1.6; }

.km-block { margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--line); }
.km-row { display: flex; align-items: center; gap: 7px; }
.km-total { font-size: 13px; color: var(--txt-3); flex-shrink: 0; }
.seg-now { margin-top: 7px; }
.seg-line { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.seg-line .sl-k { flex: 1; min-width: 0; font-size: 12px; font-weight: 600; color: var(--txt-1); }
.seg-line .sl-v { flex-shrink: 0; font-size: 12px; color: var(--txt-3); }
.seg-bar { height: 6px; border-radius: 999px; background: var(--card-2); overflow: hidden; margin-top: 6px; }
.seg-fill { height: 100%; border-radius: 999px; background: var(--accent); }
.km-hint { margin-top: 5px; font-size: 12px; color: var(--txt-3); line-height: 1.5; }
.km-hint2 { margin-top: 4px; }
.km-tools { display: flex; align-items: center; gap: 7px; margin-top: 8px; }
.km-imp { margin-top: 8px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--card-2); }
.ki-hd { display: flex; align-items: center; gap: 6px; }
.ki-tag { flex-shrink: 0; font-size: 12px; padding: 1px 6px; border-radius: 5px; background: var(--accent-soft); color: var(--accent); }
.ki-name { flex: 1; min-width: 0; font-size: 12px; color: var(--txt-1); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ki-sub { display: block; margin-top: 4px; font-size: 12px; color: var(--txt-3); }

/* ---------- 立体轨迹标题行：来源标记 + 全屏入口 ---------- */
.gc-src {
  margin-left: 6px;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--card-2);
  color: var(--txt-3);
  border: 1px solid var(--line);
  font-weight: 400;
}
.gc-src.on { background: var(--accent-soft); color: var(--accent); border-color: transparent; }
.gc-hd-r { display: inline-flex; align-items: center; gap: 10px; }
.gc-3d { color: var(--accent); font-weight: 600; }
.gc-3d:active { opacity: 0.7; }

/* 3D/2D 视图切换胶囊 */
.tv-switch {
  display: inline-flex; align-items: center; gap: 2px;
  padding: 2px; border-radius: 999px;
  background: var(--card-2, rgba(0,0,0,0.06));
  border: 1px solid var(--line);
}
.tv-opt {
  padding: 2px 9px; border-radius: 999px;
  font-size: 11px; font-weight: 700; color: var(--txt-3);
}
.tv-opt.on { background: var(--accent); color: var(--accent-ink, #fff); }

/* ---------- GPS 定位卡 ---------- */
.loc-card .gc-hd { margin-bottom: 10px; }
.loc-live { color: var(--accent); }
.loc-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.lg-cell { display: flex; flex-direction: column; gap: 1px; }
.lg-k { font-size: 11.5px; color: var(--txt-3); }
.lg-v { font-size: 17px; font-weight: 700; color: var(--txt-1); line-height: 1.15; }
.lg-u { font-size: 11px; color: var(--txt-3); }
.loc-ll { margin-top: 9px; font-size: 12px; color: var(--txt-2); }

/* ---------- 紧急求助卡 ---------- */
.sos-card { border-color: var(--danger); }
.sos-msg {
  white-space: pre-wrap;
  margin: 10px 0 0;
  padding: 10px 11px;
  border-radius: 9px;
  background: var(--bg-2);
  font-size: 12px;
  line-height: 1.65;
  color: var(--txt-2);
  font-family: inherit;
  max-height: 168px;
  overflow: auto;
}
.sos-acts { display: flex; gap: 8px; margin-top: 10px; }
.sos-acts .flex-1 { flex: 1; }
.pill.sos-solid {
  background: var(--danger);
  border-color: var(--danger);
  color: var(--danger-ink, #fff);
  font-weight: 700;
}
.pill.sos-solid:active { opacity: 0.85; }

/* ---------- 环状图 ---------- */
.ring-grid { display: flex; gap: 7px; margin: 8px 16px 0; }
.ring-grid + .ring-grid { margin-top: 7px; }
.rg-cell { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 9px 10px; border-radius: 10px; background: var(--card); border: 1px solid var(--line); }
.mini-ring { width: 52px; height: 52px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.mr-in { width: 38px; height: 38px; border-radius: 50%; background: var(--card); display: flex; align-items: baseline; justify-content: center; }
.mr-v { font-size: 13px; font-weight: 700; color: var(--txt-1); }
.mr-u { font-size: 12px; color: var(--txt-3); }
.rg-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.rg-k { font-size: 12px; color: var(--txt-3); }
.rg-v { font-size: 15px; font-weight: 700; color: var(--txt-1); margin-top: 1px; }
.rg-u { font-size: 12px; color: var(--txt-3); margin-top: 1px; white-space: nowrap; }

/* ---------- 平衡账 ---------- */
.balance-row { display: flex; gap: 7px; margin: 8px 16px 0; }
.bal-cell { flex: 1; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 7px; display: flex; flex-direction: column; align-items: center; }
.bc-k { font-size: 12px; color: var(--txt-3); }
.bc-v { font-size: 16px; font-weight: 700; margin-top: 4px; }
.bc-ok { color: var(--accent); }
.bc-warn { color: var(--warn); }
.bc-bad { color: var(--danger); }
.bc-s { font-size: 12px; color: var(--txt-3); margin-top: 2px; text-align: center; }

/* ---------- 补给单 ---------- */
.sup-sum { display: flex; gap: 5px; margin: 4px 0 8px; }
.ss-cell { flex: 1; background: var(--card-2); border-radius: 7px; padding: 7px 4px; display: flex; flex-direction: column; align-items: center; }
.ss-k { font-size: 12px; color: var(--txt-3); }
.ss-v { font-size: 13px; font-weight: 700; color: var(--txt-1); margin-top: 3px; }
.supply-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 0; border-bottom: 1px solid var(--line); }
.supply-row:last-child { border-bottom: none; }
.supply-info { flex: 1; min-width: 0; }
.supply-info .t-mute { font-size: 12px; color: var(--txt-3); }
.supply-ctrls { display: flex; align-items: center; gap: 6px; }
.supply-qty { font-size: 12px; color: var(--txt-2); width: 40px; text-align: center; }
.supply-empty { padding: 14px 0; text-align: center; font-size: 12px; color: var(--txt-3); }
.sup-add { margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 6px; }
.sup-tip { margin-bottom: 2px; line-height: 1.5; }
.add-carry { padding: 8px 13px; }
.cap-line { display: flex; align-items: center; gap: 5px; margin-top: 8px; }
.cap-line .cl-k { font-size: 12px; color: var(--txt-1); font-weight: 600; }
.cap-line .cl-v { flex: 1; font-size: 12px; color: var(--txt-3); }
.cap-line .cl-btn { font-size: 12px; color: var(--accent); padding: 3px 8px; border-radius: 999px; background: var(--card-2); }
.cap-bar { height: 5px; border-radius: 999px; background: var(--card-2); margin-top: 5px; overflow: hidden; }
.cap-fill { height: 100%; border-radius: 999px; background: var(--accent-2); }
.cap-note { margin-top: 4px; }
.cover-block { margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 8px; }
.sup-warn { margin-top: 6px; padding: 6px 9px; border-radius: 6px; background: color-mix(in srgb, var(--warn) 14%, transparent); font-size: 12px; color: var(--warn); line-height: 1.5; }

/* ---------- 更多数据 ---------- */
.more-block { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); }
.more-block.first { margin-top: 4px; padding-top: 0; border-top: none; }
.mb-title { font-size: 13px; font-weight: 700; color: var(--txt-1); margin-bottom: 6px; }
.mb-row { display: flex; align-items: center; gap: 6px; }
.mb-k { font-size: 13px; color: var(--txt-2); flex-shrink: 0; }
.mb-v { flex: 1; font-size: 12px; }
.mb-edit { font-size: 12px; color: var(--accent); padding: 3px 9px; border-radius: 999px; background: var(--card-2); }
.advice-row { display: flex; align-items: flex-start; gap: 6px; padding: 5px 0; font-size: 13px; color: var(--txt-1); line-height: 1.6; }
.adv-dot { width: 4px; height: 4px; border-radius: 50%; margin-top: 7px; flex-shrink: 0; }
.adv-dot.dot-ok { background: var(--accent-2); }
.adv-dot.dot-warn { background: var(--warn); }
.adv-dot.dot-danger { background: var(--danger); }
.adv-dot.dot-info { background: var(--info); }
.ai { flex-shrink: 0; }
.load-breakdown { margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: var(--card-2); display: flex; flex-direction: column; gap: 3px; }
.load-breakdown .lb-main { font-size: 13px; font-weight: 700; color: var(--txt-1); }
.load-breakdown .lb-sub { font-size: 12px; color: var(--txt-3); line-height: 1.5; }
.no-physio { text-align: center; padding: 6px; font-size: 12px; }
.physio-row { padding: 7px 0; border-bottom: 1px solid var(--line); }
.physio-row:last-child { border-bottom: none; }
.physio-row-l { display: flex; align-items: center; gap: 8px; }
.physio-fatigue { font-size: 12px; }
.physio-feeling { margin-top: 4px; font-size: 12px; }
.foot-blank { height: 80px; }

/* ---------- 弹层 ---------- */
.act-setup-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72); z-index: 99; display: flex; align-items: flex-end; animation: fadeIn 0.18s ease-out; }
@keyframes fadeIn { from { opacity: 0; } }
.act-setup { width: 100%; max-height: 86vh; background: var(--card); border-radius: 16px 16px 0 0; padding: 20px 16px calc(20px + var(--safe-b)); overflow-y: auto; animation: slideUp 0.24s cubic-bezier(0.4, 0, 0.2, 1); }
@keyframes slideUp { from { transform: translateY(24px); } }
.act-setup .h3 { font-size: 19px; font-weight: 300; color: var(--txt-1); margin-bottom: 14px; }
.act-setup .label { font-size: 12px; letter-spacing: 0.5px; color: var(--txt-3); margin: 12px 0 6px; font-weight: 500; }
.act-setup .input, .act-setup select.input { width: 100%; }
.act-setup .switch-row { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; font-size: 14px; color: var(--txt-1); border-bottom: 1px solid var(--line); }
.act-setup .row { display: flex; gap: 8px; margin-top: 18px; }
.act-setup .btn { flex: 1; background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line); border-radius: 8px; padding: 10px 0; text-align: center; font-size: 15px; font-weight: 500; }
.act-setup .btn.ok { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 700; }
.switch { width: 40px; height: 23px; padding: 0; border: 0; border-radius: 99px; background: var(--line-strong); position: relative; flex: none; }
.switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 17px; height: 17px; border-radius: 50%; background: var(--card); transition: left 0.18s; }
.switch.on { background: var(--accent); }
.switch.on::after { left: 20px; }
</style>
