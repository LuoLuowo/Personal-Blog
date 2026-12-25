/* ============================================================
   跨年小屋 · 云端配置 / 访问密码 / 管理员设置面板
   —— 依赖 ../js/supabase-client.js（window.XiaoLuoSupabase）
   ============================================================ */
(function () {
  "use strict";

  var CONFIG_TABLE = "newyear_config";
  var CONFIG_ROW_ID = 1;
  var UNLOCK_KEY = "xl-newyear-unlock";
  var DEFAULT_PASSWORD = "251231";

  var uploadedAudio = null;

  var state = {
    config: {},
    isAdmin: false,
    userId: null,
    cloudOk: true,
    cloudError: "",
    readyResolve: null
  };

  /* ---------- 小工具 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hashPassword(value) {
    var input = "xiaoluo-newyear:" + String(value || "").trim();
    var h1 = 0x811c9dc5;
    var h2 = 0x1000193;
    for (var i = 0; i < input.length; i += 1) {
      var code = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ code, 0x85ebca6b) >>> 0;
    }
    return "v1" + h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  function sessionGet(key) {
    try { return sessionStorage.getItem(key); } catch (err) { return null; }
  }
  function sessionSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch (err) { /* 忽略 */ }
  }

  function supabaseClient() {
    return (window.XiaoLuoSupabase && window.XiaoLuoSupabase.client) || null;
  }

  /* ---------- 样式 ---------- */
  function injectStyle() {
    if ($("#xlNyStyle")) return;
    var style = document.createElement("style");
    style.id = "xlNyStyle";
    style.textContent = [
      ".xl-hide-wishes #wishes,.xl-hide-letter #letter,.xl-hide-blessing .blessing-card,.xl-hide-goals .goals-card{display:none !important}",
      /* 锁屏 */
      ".xln-lock{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:22px;background:radial-gradient(120% 85% at 50% -10%,rgba(143,107,214,.32),transparent 62%),radial-gradient(80% 60% at 85% 8%,rgba(242,168,192,.16),transparent 66%),#070b1c}",
      ".xln-lock[hidden]{display:none !important}",
      ".xln-lock-card{width:min(420px,100%);padding:32px 26px;border:1px solid rgba(232,183,162,.26);border-radius:22px;text-align:center;background:linear-gradient(165deg,rgba(24,29,70,.92),rgba(11,16,48,.96));box-shadow:0 34px 70px -32px rgba(0,0,0,.95)}",
      ".xln-lock-card h2{margin:6px 0 8px;font-size:26px;letter-spacing:.06em;color:#f7f1ea}",
      ".xln-eyebrow{margin:0;font-size:11px;letter-spacing:.22em;color:rgba(232,183,162,.8)}",
      ".xln-desc{margin:0 0 20px;color:rgba(247,241,234,.66);font-size:13px;line-height:1.7}",
      ".xln-lock form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}",
      ".xln-lock input{width:190px;padding:12px 14px;border:1px solid rgba(232,183,162,.32);border-radius:12px;background:rgba(7,11,28,.7);color:#f7f1ea;font-size:17px;font-weight:700;letter-spacing:.42em;text-align:center;outline:none}",
      ".xln-lock input:focus{border-color:rgba(242,168,192,.7);box-shadow:0 0 0 4px rgba(242,168,192,.14)}",
      ".xln-lock input::placeholder{letter-spacing:.06em;font-size:13px;font-weight:500;color:rgba(247,241,234,.42)}",
      ".xln-lock button{padding:12px 22px;border:0;border-radius:12px;color:#1a1030;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#f2a8c0,#e8b7a2)}",
      ".xln-err{min-height:18px;margin:14px 0 0;color:#ff9d9d;font-size:12.5px;font-weight:700}",
      ".xln-loading{margin:10px 0 0;color:rgba(247,241,234,.5);font-size:12px}",
      /* 设置面板 */
      ".xln-modal{position:fixed;inset:0;z-index:130;display:none;place-items:center;padding:18px}",
      ".xln-modal.open{display:grid}",
      ".xln-mask{position:absolute;inset:0;background:rgba(4,7,18,.72);backdrop-filter:blur(6px)}",
      ".xln-panel{position:relative;width:min(760px,100%);max-height:min(88vh,860px);overflow:auto;padding:26px 24px 22px;border:1px solid rgba(232,183,162,.24);border-radius:20px;background:linear-gradient(170deg,#101535,#0a0e26);box-shadow:0 40px 90px -40px rgba(0,0,0,.95)}",
      ".xln-panel h2{margin:0 0 4px;font-size:21px;color:#f7f1ea}",
      ".xln-panel .xln-sub{margin:0 0 18px;color:rgba(247,241,234,.55);font-size:12.5px}",
      ".xln-close{position:absolute;top:14px;right:14px;width:34px;height:34px;border:1px solid rgba(232,183,162,.3);border-radius:50%;color:#f7f1ea;background:transparent;font-size:17px;line-height:1;cursor:pointer}",
      ".xln-group{margin:0 0 20px;padding:16px;border:1px solid rgba(232,183,162,.16);border-radius:14px;background:rgba(255,255,255,.02)}",
      ".xln-group > h3{margin:0 0 12px;font-size:13px;letter-spacing:.12em;color:rgba(242,168,192,.9);font-weight:700}",
      ".xln-field{display:grid;gap:6px;margin-bottom:12px}",
      ".xln-field > span{font-size:12px;color:rgba(247,241,234,.62)}",
      ".xln-field input,.xln-field textarea,.xln-field select{width:100%;padding:10px 12px;border:1px solid rgba(232,183,162,.22);border-radius:10px;background:rgba(7,11,28,.66);color:#f7f1ea;font:inherit;font-size:13px;outline:none}",
      ".xln-field textarea{min-height:120px;line-height:1.7;resize:vertical}",
      ".xln-field input:focus,.xln-field textarea:focus{border-color:rgba(242,168,192,.6)}",
      ".xln-row{display:grid;grid-template-columns:110px 1fr;gap:10px}",
      ".xln-tl-item{padding:12px;margin-bottom:12px;border:1px dashed rgba(232,183,162,.22);border-radius:12px;background:rgba(255,255,255,.015)}",
      ".xln-tl-item .xln-tl-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}",
      ".xln-tl-item .xln-tl-head strong{font-size:12px;color:rgba(247,241,234,.7);letter-spacing:.08em}",
      ".xln-mini{padding:6px 11px;border:1px solid rgba(232,183,162,.28);border-radius:999px;color:rgba(247,241,234,.82);background:transparent;font-size:12px;cursor:pointer}",
      ".xln-mini:hover{border-color:rgba(242,168,192,.65);color:#fff}",
      ".xln-mini.danger{color:#ff9d9d;border-color:rgba(255,120,120,.35)}",
      ".xln-img-preview{margin-top:8px;width:100%;max-height:150px;object-fit:cover;border-radius:10px;border:1px solid rgba(232,183,162,.2)}",
      ".xln-img-preview[hidden]{display:none}",
      ".xln-checks{display:flex;flex-wrap:wrap;gap:12px 20px}",
      ".xln-checks label{display:flex;align-items:center;gap:7px;font-size:12.5px;color:rgba(247,241,234,.75);cursor:pointer}",
      ".xln-checks input{width:15px;height:15px;accent-color:#f2a8c0}",
      ".xln-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:6px}",
      ".xln-btn{padding:11px 20px;border-radius:12px;border:1px solid rgba(232,183,162,.3);color:#f7f1ea;background:transparent;font-weight:700;font-size:13px;cursor:pointer}",
      ".xln-btn.primary{border:0;color:#1a1030;background:linear-gradient(135deg,#f2a8c0,#e8b7a2)}",
      ".xln-tip{margin:10px 0 0;color:rgba(247,241,234,.45);font-size:11.5px;line-height:1.7}",
      ".xln-warn{margin:0 0 14px;padding:10px 12px;border:1px solid rgba(255,150,120,.35);border-radius:10px;color:#ffc3ac;background:rgba(255,120,90,.08);font-size:12px;line-height:1.7}",
      ".xln-top-btn{border-color:rgba(242,168,192,.42) !important;color:#f7f1ea}",
      "@media (max-width:640px){.xln-row{grid-template-columns:1fr}.xln-panel{padding:22px 16px 18px}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  /* ---------- 锁屏 ---------- */
  var lockEl = null;

  function buildLock() {
    injectStyle();
    lockEl = document.createElement("div");
    lockEl.className = "xln-lock";
    lockEl.id = "xlNyLock";
    lockEl.innerHTML = [
      '<div class="xln-lock-card">',
      '<p class="xln-eyebrow">2026 / 2027 · NEW YEAR HOUSE</p>',
      '<h2>跨年小屋</h2>',
      '<p class="xln-desc">这间小屋上了锁，请输入 6 位密码再进去。</p>',
      '<form id="xlNyLockForm" autocomplete="off">',
      '<input id="xlNyLockInput" type="password" inputmode="numeric" maxlength="6" placeholder="6 位数字密码" aria-label="访问密码">',
      '<button type="submit">开门</button>',
      '</form>',
      '<p class="xln-err" id="xlNyLockErr"></p>',
      '<p class="xln-loading" id="xlNyLoading">正在打开小屋…</p>',
      '</div>'
    ].join("");
    document.body.appendChild(lockEl);
  }

  function waitForPassword(passwordHash) {
    return new Promise(function (resolve) {
      var form = $("#xlNyLockForm", lockEl);
      var input = $("#xlNyLockInput", lockEl);
      var err = $("#xlNyLockErr", lockEl);
      var loading = $("#xlNyLoading", lockEl);
      if (loading) loading.hidden = true;
      input.focus();
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var value = String(input.value || "").trim();
        if (!/^\d{6}$/.test(value)) {
          err.textContent = "请输入 6 位数字密码。";
          return;
        }
        if (hashPassword(value) === passwordHash) {
          sessionSet(UNLOCK_KEY, passwordHash);
          err.textContent = "";
          lockEl.hidden = true;
          resolve();
          return;
        }
        err.textContent = "密码不对，再试一次。";
        input.value = "";
        input.focus();
      });
    });
  }

  /* ---------- 云端配置 ---------- */
  function loadCloudConfig() {
    var client = supabaseClient();
    if (!client) {
      state.cloudOk = false;
      state.cloudError = "Supabase 未配置";
      return Promise.resolve(null);
    }
    return client.from(CONFIG_TABLE).select("data").eq("id", CONFIG_ROW_ID).maybeSingle()
      .then(function (res) {
        if (res.error) {
          state.cloudOk = false;
          state.cloudError = res.error.message || "读取失败";
          return null;
        }
        return (res.data && res.data.data) || null;
      })
      .catch(function (error) {
        state.cloudOk = false;
        state.cloudError = (error && error.message) || "读取失败";
        return null;
      });
  }

  function detectAdmin() {
    var client = supabaseClient();
    if (!client) return Promise.resolve(false);
    return client.auth.getUser().then(function (res) {
      var user = res && res.data ? res.data.user : null;
      if (!user) return false;
      state.userId = user.id;
      return client.from("profiles").select("is_admin").eq("id", user.id).maybeSingle().then(function (p) {
        if (p.error) return false;
        return Boolean(p.data && p.data.is_admin);
      });
    }).catch(function () { return false; });
  }

  /* ---------- 管理员面板 ---------- */
  var draft = null;
  var panelEl = null;

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value || {}));
  }

  function baseDraft() {
    var cfg = deepClone(state.config);
    var defaults = window.CONFIG_DEFAULTS || {};
    if (!Array.isArray(cfg.memories)) {
      cfg.memories = Array.isArray(defaults.memories) ? deepClone(defaults.memories) : [];
    }
    if (!cfg.features || typeof cfg.features !== "object") cfg.features = {};
    var features = {
      fireworks: cfg.features.fireworks !== false,
      wishes: cfg.features.wishes !== false,
      blessing: cfg.features.blessing !== false,
      goals: cfg.features.goals !== false,
      letter: cfg.features.letter !== false
    };
    return {
      names: cfg.names || defaults.names || "马文书 & 王茹梦",
      anniversary: cfg.anniversary || defaults.anniversary || "",
      heroSub: cfg.heroSub || defaults.heroSub || "",
      newYearTitle: cfg.newYearTitle || defaults.newYearTitle || "",
      newYearSub: cfg.newYearSub || defaults.newYearSub || "",
      letter: cfg.letter || defaults.letter || "",
      musicUrl: cfg.musicUrl || "",
      musicTitle: cfg.musicTitle || "",
      passwordHash: cfg.passwordHash || "",
      memories: cfg.memories.map(function (item) {
        return {
          date: (item && item.date) || "",
          title: (item && item.title) || "",
          text: (item && item.text) || "",
          image: (item && item.image) || ""
        };
      }),
      features: features
    };
  }

  function buildPanel() {
    panelEl = document.createElement("div");
    panelEl.className = "xln-modal";
    panelEl.id = "xlNyPanel";
    document.body.appendChild(panelEl);
  }

  function renderPanel() {
    var warn = state.cloudOk ? "" : '<p class="xln-warn">数据库还没有准备好（' + escapeHtml(state.cloudError) +
      '）。请先在 Supabase SQL Editor 执行 newyear 建表语句，否则保存不会生效。当前页面使用默认内容显示。</p>';
    var memRows = draft.memories.map(function (item, index) {
      return [
        '<div class="xln-tl-item" data-tl-index="' + index + '">',
        '<div class="xln-tl-head"><strong>时间轴 · 第 ' + (index + 1) + ' 条</strong><button class="xln-mini danger" type="button" data-tl-remove="' + index + '">删除</button></div>',
        '<div class="xln-row">',
        '<div class="xln-field"><span>日期</span><input type="date" value="' + escapeHtml(item.date) + '" data-tl-field="date"></div>',
        '<div class="xln-field"><span>标题</span><input type="text" value="' + escapeHtml(item.title) + '" data-tl-field="title" placeholder="例如：第一次见面"></div>',
        '</div>',
        '<div class="xln-field"><span>文字</span><textarea data-tl-field="text" placeholder="写一段这件事的回忆">' + escapeHtml(item.text) + '</textarea></div>',
        '<div class="xln-field"><span>图片（可上传，也可直接填图片地址）</span><input type="text" value="' + escapeHtml(item.image) + '" data-tl-field="image" placeholder="https://... 或 ./assets/01.jpg"><button class="xln-mini" type="button" data-tl-upload="' + index + '">上传图片</button><input type="file" accept="image/*" data-tl-file="' + index + '" hidden></div>',
        '<img class="xln-img-preview" src="' + escapeHtml(item.image) + '" alt=""' + (item.image ? "" : " hidden") + ">",
        "</div>"
      ].join("");
    }).join("");

    panelEl.innerHTML = [
      '<div class="xln-mask" data-xln-close></div>',
      '<section class="xln-panel" role="dialog" aria-modal="true" aria-label="跨年小屋设置">',
      '<button class="xln-close" type="button" data-xln-close aria-label="关闭">×</button>',
      "<h2>跨年小屋设置</h2>",
      '<p class="xln-sub">这里的改动会保存到云端，所有访客看到的都是最新内容。</p>',
      warn,
      '<div class="xln-group"><h3>基本文案</h3>',
      '<div class="xln-row"><div class="xln-field"><span>两个人的名字</span><input type="text" data-f="names" value="' + escapeHtml(draft.names) + '"></div>',
      '<div class="xln-field"><span>在一起的纪念日</span><input type="date" data-f="anniversary" value="' + escapeHtml(draft.anniversary) + '"></div></div>',
      '<div class="xln-field"><span>首屏副标题</span><input type="text" data-f="heroSub" value="' + escapeHtml(draft.heroSub) + '"></div>',
      '<div class="xln-row"><div class="xln-field"><span>零点后的标题</span><input type="text" data-f="newYearTitle" value="' + escapeHtml(draft.newYearTitle) + '"></div>',
      '<div class="xln-field"><span>零点后的副标题</span><input type="text" data-f="newYearSub" value="' + escapeHtml(draft.newYearSub) + '"></div></div>',
      '<div class="xln-field"><span>情书正文（每行一段，点开信后逐字打出）</span><textarea data-f="letter" style="min-height:170px">' + escapeHtml(draft.letter) + "</textarea></div>",
      '<p class="xln-tip">想要目录：在分节处单独一行用 # 开头写小标题，例如「# 第一次见面」。保存后情书顶部会自动生成简易目录，点一条就跳到那一节。</p>',
      "</div>",
      '<div class="xln-group"><h3>时间轴</h3><div data-tl-list>' + memRows + '</div>',
      '<button class="xln-mini" type="button" data-tl-add>＋ 添加一条</button>',
      '<p class="xln-tip">日期会显示成 2026.10.25 的样子；图片留空就是渐变占位图。</p></div>',
      '<div class="xln-group"><h3>背景音乐</h3>',
      '<div class="xln-row"><div class="xln-field"><span>音乐地址</span><input type="text" data-f="musicUrl" value="' + escapeHtml(draft.musicUrl) + '" placeholder="https://.../song.mp3"></div>',
      '<div class="xln-field"><span>歌名</span><input type="text" data-f="musicTitle" value="' + escapeHtml(draft.musicTitle) + '"></div></div>',
      '<button class="xln-mini" type="button" data-music-upload>上传本地音乐</button><input type="file" accept="audio/*" data-music-file hidden>',
      '<p class="xln-tip">上传后自动填入地址；留空就用页面自带的合成音乐。浏览器要求访客自己点一下右上角音乐才会响。</p></div>',
      '<div class="xln-group"><h3>页面开关</h3><div class="xln-checks">',
      '<label><input type="checkbox" data-feat="fireworks"' + (draft.features.fireworks ? " checked" : "") + ">自动放烟花</label>",
      '<label><input type="checkbox" data-feat="wishes"' + (draft.features.wishes ? " checked" : "") + ">许愿墙</label>",
      '<label><input type="checkbox" data-feat="letter"' + (draft.features.letter ? " checked" : "") + ">情书</label>",
      '<label><input type="checkbox" data-feat="blessing"' + (draft.features.blessing ? " checked" : "") + ">祝福签</label>",
      '<label><input type="checkbox" data-feat="goals"' + (draft.features.goals ? " checked" : "") + ">明年清单</label>",
      "</div></div>",
      '<div class="xln-group"><h3>访问密码</h3>',
      '<div class="xln-field"><span>新的 6 位数字密码（留空表示不修改）</span><input type="password" inputmode="numeric" maxlength="6" data-f="password" placeholder="例如：251231"></div>',
      '<p class="xln-tip">改完保存后，访客需要重新输入新密码；你自己（管理员）不受密码限制。</p></div>',
      '<div class="xln-actions"><button class="xln-btn" type="button" data-xln-close>取消</button><button class="xln-btn primary" type="button" data-xln-save>保存到云端</button></div>',
      "</section>"
    ].join("");

    bindPanel();
    panelEl.classList.add("open");
  }

  function bindPanel() {
    panelEl.querySelectorAll("[data-xln-close]").forEach(function (node) {
      node.addEventListener("click", function () { panelEl.classList.remove("open"); });
    });

    panelEl.querySelectorAll("[data-f]").forEach(function (input) {
      input.addEventListener("input", function () {
        if (input.dataset.f === "password") return;
        draft[input.dataset.f] = input.value;
      });
    });

    panelEl.querySelectorAll("[data-feat]").forEach(function (box) {
      box.addEventListener("change", function () {
        draft.features[box.dataset.feat] = box.checked;
      });
    });

    panelEl.querySelectorAll("[data-tl-field]").forEach(function (input) {
      input.addEventListener("input", function () {
        var row = input.closest("[data-tl-index]");
        if (!row) return;
        var index = Number(row.dataset.tlIndex);
        if (!draft.memories[index]) return;
        draft.memories[index][input.dataset.tlField] = input.value;
        if (input.dataset.tlField === "image") {
          var preview = row.querySelector(".xln-img-preview");
          if (preview) {
            preview.src = input.value;
            preview.hidden = !input.value;
          }
        }
      });
    });

    panelEl.querySelectorAll("[data-tl-remove]").forEach(function (button) {
      button.addEventListener("click", function () {
        draft.memories.splice(Number(button.dataset.tlRemove), 1);
        refreshTimelineRows();
      });
    });

    panelEl.querySelectorAll("[data-tl-upload]").forEach(function (button) {
      button.addEventListener("click", function () {
        var fileInput = panelEl.querySelector('[data-tl-file="' + button.dataset.tlUpload + '"]');
        if (fileInput) fileInput.click();
      });
    });

    panelEl.querySelectorAll("[data-tl-file]").forEach(function (fileInput) {
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        uploadAsset(file, "newyear-images").then(function (url) {
          var index = Number(fileInput.dataset.tlFile);
          if (!draft.memories[index]) return;
          draft.memories[index].image = url;
          refreshTimelineRows();
        }).catch(function (error) {
          alert("图片上传失败：" + ((error && error.message) || "请稍后再试"));
        }).finally(function () {
          fileInput.value = "";
        });
      });
    });

    panelEl.querySelector("[data-tl-add]")?.addEventListener("click", function () {
      if (draft.memories.length >= 12) { alert("时间轴最多 12 条。"); return; }
      draft.memories.push({ date: "", title: "", text: "", image: "" });
      refreshTimelineRows();
    });

    panelEl.querySelector("[data-music-upload]")?.addEventListener("click", function () {
      panelEl.querySelector("[data-music-file]")?.click();
    });

    panelEl.querySelector("[data-music-file]")?.addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      uploadAsset(file, "newyear-music").then(function (url) {
        draft.musicUrl = url;
        if (!draft.musicTitle) draft.musicTitle = file.name.replace(/\.[^.]+$/, "");
        var urlInput = panelEl.querySelector('[data-f="musicUrl"]');
        var titleInput = panelEl.querySelector('[data-f="musicTitle"]');
        if (urlInput) urlInput.value = draft.musicUrl;
        if (titleInput) titleInput.value = draft.musicTitle;
        alert("音乐已上传，记得点「保存到云端」。");
      }).catch(function (error) {
        alert("音乐上传失败：" + ((error && error.message) || "请稍后再试"));
      }).finally(function () {
        event.target.value = "";
      });
    });

    panelEl.querySelector("[data-xln-save]")?.addEventListener("click", saveDraft);
  }

  function refreshTimelineRows() {
    var keepOpen = panelEl.classList.contains("open");
    renderPanel();
    if (!keepOpen) panelEl.classList.remove("open");
  }

  function uploadAsset(file, folder) {
    if (!window.XiaoLuoSupabase || !state.userId) {
      return Promise.reject(new Error("需要管理员登录才能上传。"));
    }
    return window.XiaoLuoSupabase.uploadFile(state.userId, folder, file);
  }

  function saveDraft() {
    var client = supabaseClient();
    var passwordInput = panelEl.querySelector('[data-f="password"]');
    var typed = String((passwordInput && passwordInput.value) || "").trim();
    if (typed) {
      if (!/^\d{6}$/.test(typed)) { alert("访问密码必须是 6 位数字。"); return; }
      draft.passwordHash = hashPassword(typed);
    }
    if (!client) { alert("Supabase 未配置，无法保存。"); return; }
    if (!state.isAdmin) { alert("请先用管理员账号登录博客后台。"); return; }

    var payload = {
      id: CONFIG_ROW_ID,
      data: {
        names: draft.names,
        anniversary: draft.anniversary,
        heroSub: draft.heroSub,
        newYearTitle: draft.newYearTitle,
        newYearSub: draft.newYearSub,
        letter: draft.letter,
        memories: draft.memories,
        musicUrl: draft.musicUrl,
        musicTitle: draft.musicTitle,
        features: draft.features,
        passwordHash: draft.passwordHash || hashPassword(DEFAULT_PASSWORD)
      },
      updated_at: new Date().toISOString()
    };

    var button = panelEl.querySelector("[data-xln-save]");
    if (button) { button.disabled = true; button.textContent = "正在保存…"; }

    client.from(CONFIG_TABLE).upsert(payload, { onConflict: "id" }).then(function (res) {
      if (res.error) throw res.error;
      state.config = payload.data;
      alert("已保存，页面即将刷新。");
      location.reload();
    }).catch(function (error) {
      var message = (error && error.message) || "保存失败";
      var hint = "如果提示表不存在，请在 Supabase SQL Editor 执行 newyear 建表语句。";
      if (/permission denied|42501/i.test(message)) {
        hint = "这是数据库没给 anon/authenticated 授权：请在 Supabase SQL Editor 执行 newyear 授权语句（GRANT 相关那几条）。";
      } else if (/row-level security|rls/i.test(message)) {
        hint = "这是行级安全策略没放行：请确认 newyear_config_write 策略已建好，且当前账号在 profiles 里 is_admin = true。";
      }
      alert("保存失败：" + message + "\n\n" + hint);
      if (button) { button.disabled = false; button.textContent = "保存到云端"; }
    });
  }

  function openPanel() {
    if (!panelEl) buildPanel();
    draft = baseDraft();
    renderPanel();
  }

  /* ---------- 启动后处理 ---------- */
  function applyFeatureFlags(features) {
    var flags = features || {};
    document.body.classList.toggle("xl-hide-wishes", flags.wishes === false);
    document.body.classList.toggle("xl-hide-letter", flags.letter === false);
    document.body.classList.toggle("xl-hide-blessing", flags.blessing === false);
    document.body.classList.toggle("xl-hide-goals", flags.goals === false);
    var plans = document.getElementById("plans");
    if (plans) plans.hidden = flags.blessing === false && flags.goals === false;
    window.XL_NY_NO_FIREWORKS = flags.fireworks === false;
  }

  function applyMusic(config) {
    var url = config && config.musicUrl;
    if (!url) return;
    /* 缓存给烟花秀页面（fireworks.html）复用同一首背景音乐 */
    try { localStorage.setItem("xl-newyear-music", url); } catch (err) { /* 忽略 */ }
    /* 缓存给烟花秀页面（fireworks.html）复用同一首背景音乐 */
    try { localStorage.setItem("xl-newyear-music", url); } catch (err) { /* 忽略 */ }
    var btn = document.getElementById("musicBtn");
    if (!btn) return;
    var audio = document.createElement("audio");
    audio.loop = true;
    audio.preload = "none";
    audio.src = url;
    audio.style.display = "none";
    document.body.appendChild(audio);

    var fresh = btn.cloneNode(true);
    btn.parentNode.replaceChild(fresh, btn);
    uploadedAudio = audio;
    var label = fresh.querySelector("#musicLabel");
    if (label) label.textContent = config.musicTitle ? "音乐" : "音乐";

    function sync() {
      var on = !audio.paused;
      fresh.setAttribute("aria-pressed", on ? "true" : "false");
      if (label) label.textContent = on ? "暂停" : "音乐";
    }

    fresh.addEventListener("click", function () {
      if (audio.paused) {
        audio.play().then(sync).catch(function () { alert("这段音乐打不开，请检查音乐地址。"); });
      } else {
        audio.pause();
        sync();
      }
    });
    audio.addEventListener("play", sync);
    audio.addEventListener("pause", sync);
    sync();

    window.XL_NY_MUSIC_START = function () {
      if (!audio.paused) return true;
      var promise = audio.play();
      if (promise && typeof promise.then === "function") {
        promise.then(sync).catch(function () { /* 等下一次手势再试 */ });
      } else {
        sync();
      }
      return !audio.paused;
    };
  }

  /* ---------- 进页面自动放音乐 ---------- */
  var musicArmed = false;

  function musicOn() {
    if (uploadedAudio) return !uploadedAudio.paused;
    return typeof window.XL_NY_MUSIC_STATE === "function" ? window.XL_NY_MUSIC_STATE() : false;
  }

  function tryStartMusic() {
    if (typeof window.XL_NY_MUSIC_START !== "function") return false;
    try { window.XL_NY_MUSIC_START(); } catch (err) { /* 忽略 */ }
    if (window.XL_NY_BOOM && typeof window.XL_NY_BOOM.unlock === "function") {
      try { window.XL_NY_BOOM.unlock(); } catch (err) { /* 忽略 */ }
    }
    return musicOn();
  }

  function armMusicAutostart() {
    if (musicArmed) return;
    musicArmed = true;
    function onGesture() {
      if (tryStartMusic()) {
        document.removeEventListener("pointerdown", onGesture, true);
        document.removeEventListener("keydown", onGesture, true);
        document.removeEventListener("touchstart", onGesture, true);
      }
    }
    document.addEventListener("pointerdown", onGesture, true);
    document.addEventListener("keydown", onGesture, true);
    document.addEventListener("touchstart", onGesture, true);
  }

  function mountAdminButton() {
    var actions = document.querySelector(".topbar-actions");
    if (!actions || document.getElementById("xlNySettingsBtn")) return;
    var button = document.createElement("button");
    button.className = "icon-btn xln-top-btn";
    button.id = "xlNySettingsBtn";
    button.type = "button";
    button.innerHTML = "<span>设置</span>";
    button.addEventListener("click", openPanel);
    actions.insertBefore(button, actions.firstChild);
  }

  window.XL_NY_AFTER_BOOT = function (pageConfig) {
    window.CONFIG_DEFAULTS = pageConfig;
    applyFeatureFlags((window.XL_NY_CONFIG && window.XL_NY_CONFIG.features) || (pageConfig && pageConfig.features));
    applyMusic(window.XL_NY_CONFIG || {});
    if (state.isAdmin) mountAdminButton();
    if (typeof window.XL_NY_SET_ADMIN === "function") window.XL_NY_SET_ADMIN(state.isAdmin);
    if (!tryStartMusic()) armMusicAutostart();
  };

  /* ---------- 启动 ---------- */
  buildLock();

  window.XL_NY_READY = loadCloudConfig().then(function (cloud) {
    return detectAdmin().then(function (isAdmin) {
      state.isAdmin = isAdmin;
      state.config = cloud || {};
      window.XL_NY_CONFIG = state.config;
      var hash = state.config.passwordHash || hashPassword(DEFAULT_PASSWORD);
      if (isAdmin || sessionGet(UNLOCK_KEY) === hash) {
        if (lockEl) lockEl.hidden = true;
        return true;
      }
      return waitForPassword(hash);
    });
  }).catch(function () {
    if (lockEl) lockEl.hidden = true;
    return true;
  });
})();
