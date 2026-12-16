/** 全局配置：云端端点留空即纯本地离线运行（产品默认形态） */
export const CFG = {
  appName: '逃之幺幺',
  version: '1.0.0',
  cloud: {
    env: 'cloud1-d8g82w2z209d8b5ed', // 微信云开发环境 ID（与 utils/constants.js 的 CLOUD_ENV 保持一致）
    // 公网云同步入口（tzyyApi 独立部署版，与微信云函数 tzyyApi 同协议同行为）。
    // 留空 = 纯本地离线运行；填写后 App 具备公网可访问的云端读写能力
    //（快照拉取/上推、离线队列联网重放、匿名访客身份）。
    endpoint: 'https://3bed58b4871e4ffba331472fbaa47efe.app.workbuddy.host/tzyy',
  },
  // 新增模块开关（App 版相对小程序的扩展）
  modules: {
    sos: true, // 一键救援
    track: true, // 轨迹社区
    leader: true, // 领队认证
    wearable: true, // 穿戴设备接入
  },
}
export default CFG
