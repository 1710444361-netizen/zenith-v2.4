/* utils/media.js —— 出行证明凭证图片处理
 * 演示版无后端 OSS，采用「选图 → 持久化到 USER_DATA_PATH → 存 savedFilePath」，
 * 避免把 base64 直接写进 storage 撑爆 10MB 限额；读取失败时回落临时路径。 */
"use strict";

var privacy = require("./privacy");
var security = require("./security");

/**
 * 选择图片（最多 count 张，默认 2 张，与 DAO 层上限一致）
 *
 * ⚠️ 前置一步隐私授权确认：`wx.chooseMedia` 属于隐私接口，声明了
 *    `__usePrivacyCheck__` 之后，未授权时它在真机上会直接 fail 而不是弹系统询问。
 *    这里先走 utils/privacy.js 问一次，在真正拉起相册之前把授权页推出来。
 *    用户拒绝 → 返回空数组（不算异常），调用方按"没选图"继续，不会崩。
 */
function pickImages(count) {
  return privacy.ensure().then(function (authorized) {
    if (!authorized) {
      wx.showToast({ title: "需先同意隐私保护指引才能选图", icon: "none" });
      return [];
    }
    return new Promise(function (resolve, reject) {
      wx.chooseMedia({
        count: count || 2,
        mediaType: ["image"],
        sizeType: ["compressed"],
        success: function (res) {
          var files = res.tempFiles || [];
          resolve(files.map(function (f) { return f.tempFilePath; }));
        },
        fail: function (err) { reject(err); },
      });
    });
  });
}

/**
 * 图片内容安全闸门：选完先送 SecCheck，命中的直接丢弃、不落库。
 *
 * 为什么要在这里拦而不是等保存时拦：这些都是用户随手上传的图片，
 * 一旦写进本地库就有机会被上推（头像会经 profiles 上云），写进去再删等于已经传播过一轮。
 *
 * 降级：云端不可用/超时一律放行（此时不会误伤用户选图），见 utils/security.js 的能力边界说明。
 */
function screenImages(paths) {
  var list = paths || [];
  if (!list.length) return Promise.resolve([]);
  return security.filterImages(list).then(function (kept) {
    if (kept.length !== list.length) {
      wx.showToast({ title: "有图片未通过内容安全检测，已移除", icon: "none", duration: 2500 });
    }
    return kept;
  });
}

/** 临时图片 → base64 data URL（小图兜底用） */
function toDataUrl(filePath) {
  try {
    var b64 = wx.getFileSystemManager().readFileSync(filePath, "base64");
    return "data:image/jpeg;base64," + b64;
  } catch (e) {
    return filePath;
  }
}

/** 选择凭证并持久化，返回可直接用于 <image src> 的路径数组 */
function pickProofImages(count) {
  return pickImages(count).then(screenImages).then(function (paths) {
    var fs = wx.getFileSystemManager();
    return paths.map(function (p) {
      try {
        var name = "/proof_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + ".jpg";
        return fs.saveFileSync(p, wx.env.USER_DATA_PATH + name);
      } catch (e) {
        return p; // 持久化失败回落临时路径（本次会话内仍可预览）
      }
    });
  });
}

/** 选择一张图片作为头像，持久化到 USER_DATA_PATH，返回可直接用于 <image src> 的路径 */
function pickAvatar() {
  return pickImages(1).then(screenImages).then(function (paths) {
    var p = paths[0];
    if (!p) return "";
    var fs = wx.getFileSystemManager();
    try {
      var m = p.match(/\.(png|jpg|jpeg|gif|webp)$/i);
      var ext = m ? m[1].toLowerCase() : "jpg";
      var name = "/avatar_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + "." + ext;
      return fs.saveFileSync(p, wx.env.USER_DATA_PATH + name);
    } catch (e) {
      return p; // 持久化失败回落临时路径
    }
  });
}

/** 选择一张图片作为急救证书凭证，持久化到 USER_DATA_PATH，返回 <image src> 可用路径 */
function pickCertImage() {
  return pickImages(1).then(screenImages).then(function (paths) {
    var p = paths[0];
    if (!p) return "";
    var fs = wx.getFileSystemManager();
    try {
      var m = p.match(/\.(png|jpg|jpeg|gif|webp)$/i);
      var ext = m ? m[1].toLowerCase() : "jpg";
      var name = "/cert_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + "." + ext;
      return fs.saveFileSync(p, wx.env.USER_DATA_PATH + name);
    } catch (e) {
      return p;
    }
  });
}

/** 选择一张图片作为轨迹图，持久化到 USER_DATA_PATH，返回 <image src> 可用路径 */
function pickTrackImage() {
  return pickImages(1).then(screenImages).then(function (paths) {
    var p = paths[0];
    if (!p) return "";
    var fs = wx.getFileSystemManager();
    try {
      var m = p.match(/\.(png|jpg|jpeg|gif|webp)$/i);
      var ext = m ? m[1].toLowerCase() : "jpg";
      var name = "/track_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + "." + ext;
      return fs.saveFileSync(p, wx.env.USER_DATA_PATH + name);
    } catch (e) {
      return p;
    }
  });
}

module.exports = {
  pickImages: pickImages,
  toDataUrl: toDataUrl,
  pickProofImages: pickProofImages,
  pickAvatar: pickAvatar,
  pickCertImage: pickCertImage,
  pickTrackImage: pickTrackImage,
};
