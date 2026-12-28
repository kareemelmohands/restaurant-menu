// صفحة العميل: المنيو، السلة، وتأكيد الطلب. كل البيانات جاية من data.js.
(function () {
  var R = window.RESTAURANT;
  var $ = function (id) { return document.getElementById(id); };

  var ICONS = {
    skewer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20 20 4"/><circle cx="9.4" cy="14.6" r="2.7"/><circle cx="14.6" cy="9.4" r="2.7"/></svg>',
    bowl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0Z"/><path d="M8 7.5c0-1.3.9-1.7.9-2.8"/><path d="M12 7c0-1.3.9-1.7.9-2.8"/><path d="M16 7.5c0-1.3.9-1.7.9-2.8"/></svg>',
    sandwich: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13.5 12 4.5l9 9"/><path d="M4.5 17h15"/><path d="M6.5 20.5h11"/></svg>',
    mezze: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><circle cx="9" cy="8" r="1.1"/><circle cx="13" cy="6.8" r="1.1"/><circle cx="16.2" cy="8.6" r="1.1"/></svg>',
    cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8h10l-1.3 11.2H8.3Z"/><path d="M9.5 4.5 11 8"/><path d="M14.5 4.5 13 8"/></svg>',
    coffee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="9" width="11" height="8" rx="2.5"/><path d="M15.5 11h2a2 2 0 0 1 0 4h-2"/><path d="M7 20.5h9"/></svg>'
  };

  var PAY = [
    { id: "cash", label: "كاش عند الاستلام", hint: "تدفع للمندوب" },
    { id: "vodafone", label: "فودافون كاش", hint: "تحويل قبل الطلب" },
    { id: "instapay", label: "انستا باي", hint: "تحويل قبل الطلب" }
  ];

  var state = {
    code: null,
    table: null,
    cat: R.categories[0].id,
    cart: [],
    draft: null,
    pay: "cash",
    payRef: "",
    order: null,
    mode: "idle"
  };

  function tableUrl() {
    var base = location.href.split("?")[0].split("#")[0];
    return base + "?t=" + encodeURIComponent(state.table ? state.table.token : "");
  }

  function makeQr(el, text) {
    el.innerHTML = "";
    if (!window.qrcode) { el.textContent = text; return; }
    var qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    var svg = el.querySelector("svg");
    if (svg) { svg.setAttribute("width", "100%"); svg.removeAttribute("height"); }
  }

  function money(n) { return Number(n).toLocaleString("en-US") + " " + (R.currency || "جنيه"); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  // بيرجع رقم صحيح، أو null لو القيمة مش رقم صحيح.
  function asInt(value) {
    var n = Number(value);
    return Number.isFinite(n) && Math.floor(n) === n ? n : null;
  }

  // الكمية المسموحة: رقم صحيح من 1 لـ 99. أي حاجة تانية بترجع null.
  function validQty(value) {
    var n = asInt(value);
    return n !== null && n >= 1 && n <= 99 ? n : null;
  }

  // سعر الصنف أو الاختيار من ملف المنيو، ومش بنثق في أي رقم مش سليم.
  function priceOf(row) {
    var n = Number(row && row.price);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function itemById(id) {
    for (var i = 0; i < R.menu.length; i++) if (R.menu[i].id === id) return R.menu[i];
    return null;
  }
  function catName(id) {
    for (var i = 0; i < R.categories.length; i++) if (R.categories[i].id === id) return R.categories[i].name;
    return "";
  }
  function openSheet(id) {
    $(id).hidden = false;
    document.body.classList.add("locked");
  }
  function closeSheet(id) {
    $(id).hidden = true;
    if (!document.querySelector(".sheet-wrap:not([hidden])")) document.body.classList.remove("locked");
  }

  // الترابيزة بتتعرف من التوكن اللي في لينك الباركود. مفيش توكن = مفيش منيو.
  function findTable(token) {
    if (typeof token !== "string") return null;
    var wanted = token.trim().toUpperCase();
    if (!wanted) return null;

    var list = Array.isArray(R.tables) ? R.tables : [];
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (!row || typeof row.token !== "string") continue;
      if (row.token.toUpperCase() !== wanted && String(row.id || "").toUpperCase() !== wanted) continue;

      // توكن مظبوط ورقم ترابيزة مش رقم صحيح = بنرفض، مش بنحط رقم من عندنا
      var number = asInt(row.number);
      if (number === null || number < 1) return null;
      return { id: String(row.id || wanted), token: row.token, number: number };
    }
    return null;
  }

  function init() {
    var params = new URLSearchParams(location.search);
    state.code = typeof R.linkCode === "string" ? R.linkCode.toUpperCase() : "";
    state.table = findTable(params.get("t"));

    var c = R.colors || {};
    var root = document.documentElement.style;
    if (c.primary) root.setProperty("--primary", c.primary);
    if (c.primaryDark) root.setProperty("--primary-dark", c.primaryDark);
    if (c.accent) root.setProperty("--accent", c.accent);

    $("splashLogo").innerHTML = R.logo || "";
    $("splashName").textContent = R.name;
    $("splashTag").textContent = R.tagline || "";
    $("brandLogo").innerHTML = R.logo || "";
    $("brandName").textContent = R.name;
    $("brandMeta").textContent = R.hours || "";
    $("footAddress").textContent = R.address || "";
    $("footHours").textContent = R.hours || "";
    document.title = R.name + " — المنيو";

    if (!state.table) { showGate("token"); return; }

    $("splashTable").textContent = "ترابيزة " + state.table.number;
    $("tableBadge").textContent = "ترابيزة " + state.table.number;

    if (R.service !== "delivery") {
      $("rowPhone").hidden = true;
      $("rowAddress").hidden = true;
    }

    if (R.locationLock && R.locationLock.enabled) checkLocation(start);
    else start();
  }

  function start() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var wait = reduce ? 700 : 2700;
    var t = setTimeout(endSplash, wait);
    $("skipSplash").onclick = function () { clearTimeout(t); endSplash(); };

    state.cart = loadCart();
    state.order = loadOrder();

    $("splash").hidden = false;
    renderTabs();
    renderMenu();
    renderCartBar();
    bindSheets();
    connect();
  }

  function cartKey() { return "rm-cart-" + state.code + "-" + state.table.token; }
  function orderKey() { return "rm-order-" + state.code + "-" + state.table.token; }

  // السلة محفوظة لكل ترابيزة لوحدها، وبنقرا منها بس السطور اللي لسه ليها معنى.
  function loadCart() {
    var saved = store(cartKey());
    if (!Array.isArray(saved)) return [];

    var cart = [];
    for (var i = 0; i < saved.length; i++) {
      var line = saved[i];
      if (!line || typeof line.key !== "string") continue;
      var item = itemById(line.id);
      if (!item) continue;

      var qty = validQty(line.qty);
      var unit = Number(line.unit);
      if (qty === null || !Number.isFinite(unit) || unit < 0) continue;

      cart.push({
        key: line.key,
        id: item.id,
        name: item.name,
        opts: Array.isArray(line.opts) ? line.opts.filter(function (o) { return typeof o === "string"; }) : [],
        unit: unit,
        qty: qty
      });
    }
    return cart;
  }

  // الطلب المحفوظ مبيتعرضش غير لو كان فعلاً بتاع الترابيزة اللي فاتحة الصفحة.
  function loadOrder() {
    var saved = store(orderKey());
    if (!saved || typeof saved.id !== "string") return null;
    if (!saved.table || asInt(saved.table.number) !== state.table.number) return null;
    if (STATUS_ORDER.indexOf(saved.status) < 0) saved.status = "new";
    return saved;
  }

  function endSplash() {
    var sp = $("splash");
    if (sp.hidden || sp.classList.contains("hide")) return;
    sp.classList.add("hide");
    setTimeout(function () { sp.hidden = true; }, 500);
    $("menuScreen").hidden = false;
    maybeShowActiveOrder();
  }

  function showGate(kind, detail) {
    var gate = $("gate"), btn = $("gateBtn");
    gate.hidden = false;
    $("splash").hidden = true;
    $("menuScreen").hidden = true;

    if (kind === "token") {
      $("gateIcon").textContent = "▣";
      $("gateTitle").textContent = "امسح الباركود اللي على الترابيزة";
      $("gateText").textContent = "المنيو بيفتح من باركود الترابيزة بس، وكل باركود مربوط بترابيزة معينة. افتح كاميرا الموبايل وقرّبها من الباركود اللي قدامك.";
      $("gateFoot").textContent = "الباركود مش شغال؟ كلم الجرسون.";
      btn.hidden = true;
    } else if (kind === "far") {
      $("gateIcon").textContent = "⌖";
      $("gateTitle").textContent = "إنت مش في المطعم";
      $("gateText").textContent = detail || "الباركود بيشتغل جوه المطعم بس.";
      $("gateFoot").textContent = "لو إنت قاعد جوه فعلاً، جرّب تاني أو كلم الجرسون.";
      btn.hidden = false;
      btn.textContent = "حاول تاني";
      btn.onclick = function () { gate.hidden = true; checkLocation(start); };
    }
  }

  function distanceMeters(lat1, lon1, lat2, lon2) {
    var R2 = 6371000, toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad, dLon = (lon2 - lon1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // قفل المكان اختياري. لو المتصفح رفض اللوكيشن، المنيو بيفتح عادي.
  function checkLocation(next) {
    var L = R.locationLock || {};
    if (!navigator.geolocation) { next(); return; }
    $("gate").hidden = false;
    $("gateIcon").textContent = "⌖";
    $("gateTitle").textContent = "بنتأكد إنك في المكان";
    $("gateText").textContent = "المتصفح هيسألك إذن اللوكيشن مرة واحدة، عشان نتأكد إن الباركود بيتقرا من جوه المطعم.";
    $("gateFoot").textContent = "";
    $("gateBtn").hidden = true;

    navigator.geolocation.getCurrentPosition(function (pos) {
      var acc = pos.coords.accuracy || 0;
      var d = distanceMeters(pos.coords.latitude, pos.coords.longitude, L.lat, L.lng);
      var allowed = (L.radiusMeters || 250) + Math.min(acc, L.maxAccuracyMeters || 400);
      if (d <= allowed) { $("gate").hidden = true; next(); }
      else { showGate("far", "إنت بعيد عن المطعم بحوالي " + Math.round(d) + " متر. الباركود بيشتغل جوه المكان بس."); }
    }, function () {
      $("gate").hidden = true;
      next();
      setTimeout(function () { toast("مكانش ممكن نتأكد إنك في المكان، بس المنيو مفتوح عادي."); }, 3200);
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }

  function toast(msg) {
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 5200);
  }

  function connect() {
    var joined = Realtime.connect({
      code: state.code,
      role: "client",
      onState: onConnState,
      onStatus: onStatusUpdate
    });
    if (!joined) onConnState("invalid", "invalid");
  }

  function onConnState(stateName, mode) {
    state.mode = mode;
    var bar = $("connBar");
    var txt = $("connText");
    if (stateName === "invalid") {
      bar.hidden = false; bar.className = "conn offline";
      txt.textContent = "كود المطعم مش مظبوط في data.js، فالاتصال مش هيشتغل.";
      return;
    }
    if (stateName === "online") {
      bar.hidden = false; bar.className = "conn online";
      txt.textContent = "متصل بالمطبخ — طلبك بيوصل لحظيًا";
    } else if (stateName === "local") {
      bar.hidden = false; bar.className = "conn local";
      txt.textContent = "وضع تجريبي بدون نت — الطلب بيوصل لتاب المطبخ على نفس الجهاز";
    } else if (stateName === "offline") {
      bar.hidden = false; bar.className = "conn offline";
      txt.textContent = "النت قطع — بجرّب أرجع الاتصال";
    } else {
      bar.hidden = false; bar.className = "conn";
      txt.textContent = "بيحاول يتصل بالمطبخ…";
    }
  }

  function onStatusUpdate(msg) {
    if (!state.order || typeof msg.id !== "string" || msg.id !== state.order.id) return;
    if (STATUS_ORDER.indexOf(msg.status) < 0) return;
    state.order.status = msg.status;
    store(orderKey(), state.order);
    if (!$("sentSheet").hidden) renderSent();
    var pill = document.querySelector(".active-order");
    if (pill) renderActivePill(pill);
  }

  function renderTabs() {
    var wrap = $("tabs");
    wrap.innerHTML = "";
    R.categories.forEach(function (cat) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tab" + (cat.id === state.cat ? " active" : "");
      b.textContent = cat.name;
      b.onclick = function () {
        state.cat = cat.id;
        renderTabs(); renderMenu();
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      wrap.appendChild(b);
    });
  }

  function renderMenu() {
    var list = $("menuList");
    list.innerHTML = "";
    R.menu.filter(function (it) { return it.cat === state.cat; }).forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "item";
      b.setAttribute("data-id", it.id);
      b.innerHTML =
        '<div class="item-icon">' + (ICONS[it.icon] || ICONS.bowl) + "</div>" +
        '<div class="item-main">' +
          '<div class="item-top"><span class="item-name">' + esc(it.name) + "</span>" +
          '<span class="item-price">' + money(it.price) + "</span></div>" +
          '<div class="item-desc">' + esc(it.desc || "") + "</div>" +
          (it.tag ? '<span class="tag">' + esc(it.tag) + "</span>" : "") +
        "</div>" +
        '<span class="plus" aria-hidden="true">+</span>';
      b.onclick = function () { openItem(it.id); };
      list.appendChild(b);
    });
  }

  function openItem(id) {
    var it = itemById(id);
    if (!it) return;
    state.draft = { item: it, qty: 1, sel: {} };
    (it.options || []).forEach(function (g) {
      if (g.required && g.choices.length) state.draft.sel[g.id] = [g.choices[0].id];
      else state.draft.sel[g.id] = [];
    });
    renderItem();
    openSheet("itemSheet");
  }

  function draftUnitPrice() {
    var d = state.draft, p = priceOf(d.item) || 0;
    (d.item.options || []).forEach(function (g) {
      (d.sel[g.id] || []).forEach(function (cid) {
        var ch = g.choices.filter(function (c) { return c.id === cid; })[0];
        if (ch) p += priceOf(ch) || 0;
      });
    });
    return p;
  }

  function renderItem() {
    var d = state.draft, it = d.item;
    var html = '<div class="item-hero">' +
      '<div class="item-icon">' + (ICONS[it.icon] || ICONS.bowl) + "</div>" +
      "<div><h2 id=\"itemName\">" + esc(it.name) + "</h2>" +
      '<div class="price">' + money(it.price) + " · " + esc(catName(it.cat)) + "</div></div></div>" +
      '<p class="item-long">' + esc(it.desc || "") + "</p>";

    (it.options || []).forEach(function (g) {
      html += '<div class="opt-group"><div class="opt-head"><b>' + esc(g.label) + "</b><span>" +
        (g.type === "multi" ? "تقدر تختار أكتر من واحد" : (g.required ? "اختيار مطلوب" : "اختياري")) +
        "</span></div>";
      g.choices.forEach(function (ch) {
        var on = (d.sel[g.id] || []).indexOf(ch.id) > -1;
        html += '<button type="button" class="opt-row ' + (g.type === "multi" ? "" : "radio") + (on ? " on" : "") +
          '" data-g="' + esc(g.id) + '" data-c="' + esc(ch.id) + '">' +
          '<span class="lbl"><span class="box"></span>' + esc(ch.label) + "</span>" +
          '<span class="extra">' + (ch.price ? "+ " + money(ch.price) : "مجانًا") + "</span></button>";
      });
      html += "</div>";
    });

    $("itemBody").innerHTML = html;
    $("itemBody").querySelectorAll(".opt-row").forEach(function (row) {
      row.onclick = function () {
        var gid = row.getAttribute("data-g"), cid = row.getAttribute("data-c");
        var g = d.item.options.filter(function (x) { return x.id === gid; })[0];
        var cur = d.sel[gid] || [];
        if (g.type === "multi") {
          var i = cur.indexOf(cid);
          if (i > -1) cur.splice(i, 1); else cur.push(cid);
        } else {
          cur = [cid];
        }
        d.sel[gid] = cur;
        renderItem();
      };
    });

    $("qValue").textContent = d.qty;
    $("addBtn").textContent = "أضف للسلة · " + money(draftUnitPrice() * d.qty);
  }

  // نفس الصنف بنفس الاختيارات بيتجمع في سطر واحد بدل سطرين.
  function setQty(value) {
    var qty = validQty(value);
    if (qty === null) return;
    state.draft.qty = qty;
    renderItem();
  }

  function addToCart() {
    var d = state.draft, it = d.item;
    var qty = validQty(d.qty);
    var base = priceOf(it);
    if (qty === null || base === null) return;

    var opts = [], extra = 0;
    (it.options || []).forEach(function (g) {
      (d.sel[g.id] || []).forEach(function (cid) {
        var ch = g.choices.filter(function (c) { return c.id === cid; })[0];
        if (!ch) return;
        opts.push(ch.label);
        extra += priceOf(ch) || 0;
      });
    });
    var key = it.id + "|" + Object.keys(d.sel).sort().map(function (k) {
      return d.sel[k].slice().sort().join(",");
    }).join("|");

    var found = null;
    for (var i = 0; i < state.cart.length; i++) if (state.cart[i].key === key) found = state.cart[i];
    if (found) found.qty = validQty(found.qty + qty) || found.qty;
    else state.cart.push({ key: key, id: it.id, name: it.name, opts: opts, unit: base + extra, qty: qty });

    saveCart();
    renderCartBar();
    closeSheet("itemSheet");
  }

  function saveCart() {
    store(cartKey(), state.cart);
    renderCartBar();
    if (!$("cartSheet").hidden) renderCart();
  }

  function cartSubtotal() {
    return state.cart.reduce(function (s, l) { return s + l.unit * l.qty; }, 0);
  }
  function cartCount() {
    return state.cart.reduce(function (s, l) { return s + l.qty; }, 0);
  }
  function deliveryFee() {
    if (R.service !== "delivery") return 0;
    var d = R.delivery || { fee: 0, freeOver: 0 };
    var sub = cartSubtotal();
    if (!d.fee) return 0;
    if (d.freeOver && sub >= d.freeOver) return 0;
    return d.fee;
  }

  function renderCartBar() {
    var bar = $("cartBar");
    if (!state.cart.length) { bar.hidden = true; return; }
    bar.hidden = false;
    $("cartCount").textContent = cartCount();
    $("cartTotal").textContent = money(cartSubtotal() + deliveryFee());
  }

  function renderCart() {
    var box = $("cartLines");
    if (!state.cart.length) {
      box.innerHTML = '<p class="muted" style="padding:12px 0">السلة فاضية. اختار من المنيو الأول.</p>';
    } else {
      box.innerHTML = state.cart.map(function (l, i) {
        return '<div class="line"><div class="line-main">' +
          '<div class="line-name">' + esc(l.name) + "</div>" +
          (l.opts.length ? '<div class="line-opts">' + esc(l.opts.join(" · ")) + "</div>" : "") +
          '<div class="line-ctl">' +
            '<button type="button" data-act="minus" data-i="' + i + '" aria-label="تقليل">−</button>' +
            '<span class="n">' + l.qty + "</span>" +
            '<button type="button" data-act="plus" data-i="' + i + '" aria-label="زيادة">+</button>' +
            '<button type="button" class="line-del" data-act="del" data-i="' + i + '">حذف</button>' +
          "</div></div>" +
          '<div class="line-price">' + money(l.unit * l.qty) + "</div></div>";
      }).join("");
    }

    var sub = cartSubtotal(), fee = deliveryFee(), total = sub + fee;
    var min = (R.delivery && R.delivery.minOrder) || 0;
    var html =
      "<div><span>المجموع</span><span>" + money(sub) + "</span></div>" +
      "<div><span>التوصيل</span><span>" + (fee ? money(fee) : "مجانًا") + "</span></div>" +
      '<div class="grand"><span>الإجمالي</span><span>' + money(total) + "</span></div>";
    if (min && sub < min) {
      html += '<div class="note">أقل قيمة للطلب ' + money(min) + " — ناقصك " + money(min - sub) + "</div>";
    }
    $("cartTotals").innerHTML = html;

    box.querySelectorAll("button[data-act]").forEach(function (b) {
      b.onclick = function () {
        var i = Number(b.getAttribute("data-i")), act = b.getAttribute("data-act");
        if (act === "plus") state.cart[i].qty = validQty(state.cart[i].qty + 1) || state.cart[i].qty;
        if (act === "minus") {
          var next = validQty(state.cart[i].qty - 1);
          if (next === null) state.cart.splice(i, 1);
          else state.cart[i].qty = next;
        }
        if (act === "del") state.cart.splice(i, 1);
        saveCart();
      };
    });

    renderPay();
  }

  function renderPay() {
    if (!PAY.some(function (p) { return p.id === state.pay; })) state.pay = "cash";
    var wrap = $("payOptions");
    wrap.innerHTML = PAY.map(function (p) {
      return '<button type="button" class="pay-row' + (state.pay === p.id ? " on" : "") + '" data-pay="' + p.id + '">' +
        '<span class="lbl"><span class="box"></span>' + esc(p.label) + "</span>" +
        '<span class="hint">' + esc(p.hint) + "</span></button>";
    }).join("");
    wrap.querySelectorAll("[data-pay]").forEach(function (b) {
      b.onclick = function () { state.pay = b.getAttribute("data-pay"); renderPay(); };
    });

    var info = $("payInfo");
    var total = cartSubtotal() + deliveryFee();
    if (state.pay === "cash") {
      info.hidden = true; info.innerHTML = "";
    } else {
      info.hidden = false;
      var target = state.pay === "vodafone" ? (R.payments.vodafone || "") : (R.payments.instapay || "");
      info.innerHTML = "حوّل <span class=\"amt\">" + money(total) + "</span> على " +
        (state.pay === "vodafone" ? "فودافون كاش: " : "انستا باي: ") + "<b>" + esc(target) + "</b>" +
        '<div style="margin-top:8px;font-size:13px">بعد التحويل اكتب رقم العملية تحت (اختياري) والمطبخ يتأكد قبل ما يجهز.</div>' +
        '<input id="fRef" class="pay-ref" placeholder="رقم العملية" value="' + esc(state.payRef) + '">';
      var ref = $("fRef");
      if (ref) ref.oninput = function () { state.payRef = ref.value; };
    }
  }

  function validate() {
    var name = $("fName").value.trim();
    var phone = $("fPhone").value.replace(/[^\d]/g, "");
    var addr = $("fAddress").value.trim();
    var notes = $("fNotes").value.trim();
    ["fName", "fPhone", "fAddress"].forEach(function (id) { $(id).classList.remove("bad"); });
    var err = $("formErr");
    if (err) err.hidden = true;

    if (!state.cart.length) return fail(err, "السلة فاضية.", null);

    if (R.service === "delivery") {
      if (name.length < 2) return fail(err, "اكتب اسمك الأول.", "fName");
      if (!/^01[0125]\d{8}$/.test(phone)) return fail(err, "رقم الموبايل مش مظبوط. اكتبه 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015.", "fPhone");
      if (addr.length < 6) return fail(err, "اكتب العنوان بالتفصيل (شارع ورقم العمارة).", "fAddress");
      var min = (R.delivery && R.delivery.minOrder) || 0;
      if (min && cartSubtotal() < min) return fail(err, "أقل قيمة للطلب " + money(min) + ".", null);
    }
    return { name: name, phone: phone, address: addr, notes: notes };
  }

  function fail(errEl, msg, fieldId) {
    errEl.hidden = false;
    errEl.textContent = msg;
    if (fieldId) { $(fieldId).classList.add("bad"); $(fieldId).focus(); }
    return null;
  }

  // الطلب بيروح على قناة المطعم، وشاشة المطبخ سامعاها.
  function sendOrder() {
    var customer = validate();
    if (!customer) return;

    var method = PAY.filter(function (p) { return p.id === state.pay; })[0] || PAY[0];

    var items = [];
    for (var i = 0; i < state.cart.length; i++) {
      var line = state.cart[i];
      var item = itemById(line.id);
      var qty = validQty(line.qty);
      var unit = Number(line.unit);
      if (!item || qty === null || !Number.isFinite(unit) || unit < 0) {
        toast("فيه سطر في السلة مش مظبوط. امسحه وجرّب تاني.");
        return;
      }
      items.push({ name: item.name, opts: line.opts, qty: qty, unit: unit, total: unit * qty });
    }
    if (!items.length) return;

    var sub = cartSubtotal(), fee = deliveryFee();
    var order = {
      id: "R-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
      at: new Date().toISOString(),
      table: { number: state.table.number, id: state.table.id },
      customer: customer,
      items: items,
      subtotal: sub,
      fee: fee,
      total: sub + fee,
      payment: { method: method.id, label: method.label, ref: state.payRef.trim().slice(0, 40) },
      status: "new"
    };

    Realtime.sendOrder(order);
    state.order = order;
    store(orderKey(), order);

    state.cart = [];
    state.payRef = "";
    saveCart();
    closeSheet("cartSheet");
    renderSent();
    openSheet("sentSheet");
  }

  var STATUS_ORDER = ["new", "preparing", "done"];

  var STATUS_TEXT = {
    new: { title: "وصل للمطبخ", sub: "المطبخ استلم طلبك" },
    preparing: { title: "بيتحضر", sub: "المطبخ بدأ يجهز طلبك" },
    done: { title: "تم التسليم", sub: "بالهنا والشفا" }
  };

  function renderSent() {
    var o = state.order;
    if (!o) return;
    var idx = STATUS_ORDER.indexOf(o.status);
    var steps = ["new", "preparing", "done"].map(function (s, i) {
      var cls = i < idx ? "step done" : (i === idx ? "step now" : "step");
      return '<div class="' + cls + '"><span class="bullet">' + (i < idx ? "✓" : "") + "</span>" +
        '<span class="txt"><b>' + STATUS_TEXT[s].title + "</b><span>" + STATUS_TEXT[s].sub + "</span></span></div>";
    }).join("");

    var lines = o.items.map(function (it) {
      return "<div><span>" + esc(it.qty + " × " + it.name + (it.opts.length ? " (" + it.opts.join(" · ") + ")" : "")) +
        "</span><span>" + money(it.total) + "</span></div>";
    }).join("");

    $("sentBody").innerHTML =
      '<div class="sent-head"><div class="sent-check">✓</div>' +
      "<h2>طلبك وصل</h2><p>المطبخ شافه على الشاشة · ترابيزة " + esc(o.table.number) + "</p>" +
      '<span class="order-no">' + esc(o.id) + "</span></div>" +
      '<div class="steps">' + steps + "</div>" +
      '<div class="recap">' + lines +
        '<div><span>التوصيل</span><span>' + (o.fee ? money(o.fee) : "مجانًا") + "</span></div>" +
        '<div class="grand"><span>الإجمالي</span><span>' + money(o.total) + "</span></div>" +
        '<div><span>الدفع</span><span>' + esc(o.payment.label) + "</span></div>" +
      "</div>" +
      '<p class="muted" style="margin-top:12px">لو حصل تأخير، كلم الجرسون وقول له رقم الطلب.</p>';
  }

  function maybeShowActiveOrder() {
    var o = state.order;
    if (!o || o.status === "done") return;
    var pill = document.createElement("button");
    pill.type = "button";
    pill.className = "conn active-order";
    pill.onclick = function () { renderSent(); openSheet("sentSheet"); };
    $("menuScreen").insertBefore(pill, $("tabs"));
    renderActivePill(pill);
  }

  function renderActivePill(pill) {
    var o = state.order;
    var t = (STATUS_TEXT[o.status] || STATUS_TEXT.new).title;
    pill.innerHTML = '<span class="dot"></span><span>طلبك ' + esc(o.id) + " — " + esc(t) + " · تابع الطلب</span>";
  }

  function bindSheets() {
    document.querySelectorAll("[data-close]").forEach(function (el) {
      el.addEventListener("click", function () {
        var wrap = el.closest(".sheet-wrap");
        if (wrap) closeSheet(wrap.id);
      });
    });
    $("qMinus").onclick = function () { setQty(state.draft.qty - 1); };
    $("qPlus").onclick = function () { setQty(state.draft.qty + 1); };
    $("addBtn").onclick = addToCart;
    $("cartBar").onclick = function () { renderCart(); openSheet("cartSheet"); };
    $("sendBtn").onclick = sendOrder;
    $("newOrderBtn").onclick = function () { closeSheet("sentSheet"); };

    $("qrBtn").onclick = function () {
      var url = tableUrl();
      $("qrUrl").textContent = url;
      makeQr($("qrBox"), url);
      openSheet("qrSheet");
    };
  }

  document.addEventListener("DOMContentLoaded", init);
})();
