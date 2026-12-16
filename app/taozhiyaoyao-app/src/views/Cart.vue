<template>
  <div class="page no-tab cart-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">购物车</div>
      <div class="pgb" v-if="cartCount" @click="clear">清空</div>
    </div>


    <template v-if="items.length">
      <div class="list">
        <div v-for="x in items" :key="x.item.id" class="ci">
          <div class="ci-img" @click="go(detailTo(x.item))">
            <img v-if="x.item.photo" :src="x.item.photo" :alt="x.item.name" />
            <span v-else class="glyph">{{ x.item.glyph }}</span>
          </div>
          <div class="ci-main">
            <div class="ci-name" @click="go(detailTo(x.item))">{{ x.item.name }}</div>
            <div class="tiny">{{ x.item.spec || x.item.unit }}</div>
            <div class="ci-row">
              <span class="ci-price">¥{{ x.item.price }}</span>
              <div class="stepper">
                <span class="sp" @click="setQty(x.item.id, x.qty - 1)">−</span>
                <span class="sp-n">{{ x.qty }}</span>
                <span class="sp" @click="setQty(x.item.id, x.qty + 1)">＋</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 凑单提示 / 住宿提示：把商业逻辑说清楚 -->
      <div v-if="stayOnly" class="tip card">
        农家乐是预订，无需运费 · 房费<b>平台抽成 ¥0</b>，硬成本之外全部结算给农户
      </div>
      <div v-else-if="cartShip > 0" class="tip card">
        再买 <b>¥{{ 999 - cartTotal }}</b> 免运费（当前运费 ¥{{ cartShip }}）
      </div>
      <div v-else class="tip card">已满足包邮条件 · 会员下单再享 95 折</div>

      <div class="sect">
        <span class="st">{{ stayOnly ? '入住信息' : '收货信息' }}</span>
        <span class="sa">演示流程，不发起真实支付</span>
      </div>
      <div class="list form">
        <div class="frow"><label>{{ stayOnly ? '入住人' : '收货人' }}</label><input v-model="form.name" placeholder="姓名" /></div>
        <div class="frow"><label>手机号</label><input v-model="form.phone" placeholder="11 位手机号" inputmode="numeric" /></div>
        <div v-if="!stayOnly" class="frow"><label>地址</label><input v-model="form.addr" placeholder="省 / 市 / 区 / 详细地址" /></div>
      </div>

      <div class="sect"><span class="st">费用明细</span></div>
      <div class="list">
        <div class="lrow"><div class="lmain"><div class="lt">商品合计</div></div><div class="tiny">¥{{ cartTotal }}</div></div>
        <div v-if="cartDiscount" class="lrow">
          <div class="lmain"><div class="lt">会员折扣</div><div class="ls">救援会员 95 折</div></div>
          <div class="tiny">−¥{{ cartDiscount }}</div>
        </div>
        <div class="lrow">
          <div class="lmain"><div class="lt">运费</div></div>
          <div class="tiny">{{ stayOnly ? '预订无需运费' : cartShip ? '¥' + cartShip : '免运费' }}</div>
        </div>
        <div v-if="cartFarmerCut" class="lrow">
          <div class="lmain">
            <div class="lt">其中直接给农户</div>
            <div class="ls">
              按结算价打给合作社 · 平台抽成 ¥0
              <span v-if="cartOrigins.length">· {{ cartOrigins.join('、') }}</span>
            </div>
          </div>
          <div class="tiny farm">¥{{ cartFarmerCut }}</div>
        </div>
      </div>
    </template>

    <div v-else class="empty">
      <div class="e-i">🛒</div>
      <div class="e-t">购物车是空的</div>
      <div class="tiny">去装备严选看看，按你的行程挑会更快</div>
      <div class="btn btn-primary" style="margin-top: 14px" @click="go('/shop')">去逛装备</div>
    </div>

    <div v-if="items.length" class="bar">
      <div class="bar-sum">
        <div class="bs-1">实付 <b>¥{{ cartPay }}</b></div>
        <div class="tiny">共 {{ cartCount }} 件</div>
      </div>
      <div class="btn btn-primary bar-go" @click="submit">
        {{ cartFarmerCut ? `提交订单 · 为农户带去 ¥${cartFarmerCut}` : '提交订单' }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import {
  cartItems as items,
  cartCount,
  cartTotal,
  cartShip,
  cartDiscount,
  cartPay,
  cartFarmerCut,
  cartOrigins,
  cartKind,
  setQty,
  clearCart,
  checkout,
} from '../store/commerce.js'
import { toast } from '../wx/toast.js'

/** 纯住宿单：要用「入住人」而不是「收货人」，也不该收运费 */
const stayOnly = computed(() => cartKind.value === 'farmstay')

const router = useRouter()
const back = () => safeBack('/shop')
const go = (p) => router.push(p)

/* 农家乐不进商品详情页（那边是路餐/装备的口径），直接回住宿页 */
const detailTo = (it) => (it.village ? '/stay' : '/shop-item?id=' + it.id)

const form = reactive({ name: '', phone: '', addr: '' })

function clear() {
  clearCart()
  toast({ title: '已清空购物车', icon: 'none' })
}

function submit() {
  if (!form.name || !form.phone) {
    toast({ title: '请填写收货人和手机号', icon: 'none' })
    return
  }
  const order = checkout({ ...form })
  if (!order) return
  toast({ title: '下单成功', icon: 'success' })
  router.replace('/orders')
}
</script>

<style scoped>
.cart-page {
  padding-bottom: calc(78px + var(--safe-b));
}
.farm {
  color: var(--accent);
  font-weight: 700;
  font-size: 14px;
}
.ci {
  display: flex;
  gap: 11px;
  padding: 12px;
  border-bottom: 1px solid var(--line);
}
.ci:last-child {
  border-bottom: 0;
}
.ci-img {
  width: 76px;
  height: 58px;
  border-radius: 9px;
  overflow: hidden;
  background: var(--bg-2);
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ci-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ci-img .glyph {
  font-size: 22px;
  font-weight: 700;
  color: var(--accent);
}
.ci-main {
  flex: 1;
  min-width: 0;
}
.ci-name {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}
.ci-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.ci-price {
  font-size: 15px;
  font-weight: 700;
  color: var(--accent);
}
.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
}
.sp {
  width: 30px;
  text-align: center;
  font-size: 15px;
  color: var(--txt-2);
  padding: 2px 0;
}
.sp:active {
  background: var(--accent-soft);
  color: var(--accent);
}
.sp-n {
  min-width: 28px;
  text-align: center;
  font-size: 13px;
  border-left: 1px solid var(--line);
  border-right: 1px solid var(--line);
  padding: 2px 0;
}

.tip {
  font-size: 13px;
  color: var(--txt-2);
  padding: 11px 14px;
  margin: 12px 0 0;
}
.tip b {
  color: var(--accent);
}

.form .frow {
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
}
.form .frow:last-child {
  border-bottom: 0;
}
.form label {
  margin: 0 0 5px;
}

.empty {
  text-align: center;
  padding: 56px 20px;
}
.e-i {
  font-size: 44px;
  opacity: 0.5;
}
.e-t {
  font-size: 16px;
  font-weight: 600;
  margin: 10px 0 4px;
}

.bar-sum {
  flex: 1;
}
.bs-1 {
  font-size: 14px;
}
.bs-1 b {
  font-size: 19px;
  color: var(--accent);
}
.bar-go {
  flex: none;
  padding: 11px 26px;
}
</style>
