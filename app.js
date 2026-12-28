// صفحة العميل — منيو ستوري: كل طبق شاشة كاملة بصورة كبيرة، لمسة تحطه في الصينية،
// سحب لفوق للطبق اللي بعده. البيانات كلها من data.js.
(function () {
  var R = window.RESTAURANT;
  var $ = function (id) { return document.getElementById(id); };

  var ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l6-6 6 6"/></svg>',
    tune: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8h10M18 8h2M4 16h4M12 16h8"/><circle cx="16" cy="8" r="2"/><circle cx="10" cy="16" r="2"/></svg>'
  };

  var PAY = [
    { id: "cash", label: "كاش عند الاستلام", hint: "تدفع للمندوب" },
    { id: "vodafone", label: "فودافون كاش", hint: "تحويل قبل الطلب" },
    { id: "instapay", label: "انستا باي", hint: "تحويل قبل الطلب" }
  ];

  var STATUS_ORDER = ["new", "preparing", "done"];
  var STATUS_TEXT = {
    new: { title: "وصل للمطبخ", sub: "المطبخ استلم طلبك" },
    preparing: { title: "بيتحضر", sub: "المطبخ بدأ يجهز طلبك" },
    done: { title: "تم التسليم", sub: "بالهنا والشفا" }
  };

  var state = {
    code: null,
    table: null,
    cart: [],
    draft: null,
    pay: "cash",
    payRef: "",
    order: null,
    mode: "idle",
    flat: [],
    active: -1,
    toastTimer: null
  };

  /* ---------------------------------------------------------------- أدوات */

  function money(n) { return Number(n).toLocaleString("en-US") + " " + (R.currency || "جنيه"); }
  function num(n) { return Number(n).toLocaleString("en-US"); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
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
  function asInt(value) {
    var n = Number(value);
    return Number.isFinite(n) && Math.floor(n) === n ? n : null;
  }
  function validQty(value) {
    var n = asInt(value);
    return n !== null && n >= 1 && n <= 99 ? n : null;
  }
  function priceOf(row) {
    var n = Number(row && row.price);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  function itemById(id) {
    for (var i = 0; i < R.menu.length; i++) if (R.menu[i].id === id) return R.menu[i];
    return null;
  }
  function catOf(id) {
    for (var i = 0; i < R.categories.length; i++) if (R.categories[i].id === id) return R.categories[i];
    return null;
  }
  function motionOff() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function hasOptions(it) { return !!(it.options && it.options.length); }

  /* ---------------------------------------------------------------- الترابيزة */

  function findTable(token) {
    if (typeof token !== "string") return null;
    var wanted = token.trim().toUpperCase();
    if (!wanted) return null;
    var list = Array.isArray(R.tables) ? R.tables : [];
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (!row || typeof row.token !== "string") continue;
      if (row.token.toUpperCase() !== wanted && String(row.id || "").toUpperCase() !== wanted) continue;
      var number = asInt(row.number);
      if (number === null || number < 1) return null;
      return { id: String(row.id || wanted), token: row.token, number: number };
    }
    return null;
  }

  /* ---------------------------------------------------------------- البداية */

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
    $("hudLogo").innerHTML = R.logo || "";
    $("hudName").textContent = R.name;
    document.title = R.name + " — المنيو";

    if (!state.table) { showGate("token"); return; }

    $("splashTable").textContent = "ترابيزة " + state.table.number;
    $("hudTable").textContent = "ترابيزة " + state.table.number;

    if (R.service !== "delivery") {
      $("rowPhone").hidden = true;
      $("rowAddress").hidden = true;
    }

    if (R.locationLock && R.locationLock.enabled) checkLocation(start);
    else start();
  }

  function start() {
    state.cart = loadCart();
    state.order = loadOrder();

    renderStory();
    renderRail();
    renderTray();
    bindSheets();
    bindStory();

    $("splash").hidden = false;
    var wait = motionOff() ? 600 : 2100;
    var t = setTimeout(endSplash, wait);
    $("skipSplash").onclick = function () { clearTimeout(t); endSplash(); };

    connect();
  }

  function endSplash() {
    var sp = $("splash");
    if (sp.hidden || sp.classList.contains("hide")) return;
    sp.classList.add("hide");
    setTimeout(function () { sp.hidden = true; }, 520);
    $("storyScreen").hidden = false;
    markIn(0);
  }

  function showGate(kind, detail) {
    var gate = $("gate"), btn = $("gateBtn");
    gate.hidden = false;
    $("splash").hidden = true;
    $("storyScreen").hidden = true;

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

  /* ---------------------------------------------------------------- الستوري */

  function buildFlat() {
    var flat = [];
    R.categories.forEach(function (cat) {
      R.menu.filter(function (it) { return it.cat === cat.id; }).forEach(function (it) {
        flat.push({ item: it, cat: cat });
      });
    });
    return flat;
  }

  function renderStory() {
    var feed = $("feed");
    feed.innerHTML = "";
    state.flat = buildFlat();

    state.flat.forEach(function (row, i) {
      var it = row.item;
      var next = state.flat[i + 1];
      var sec = document.createElement("article");
      sec.className = "dish";
      sec.setAttribute("data-i", i);
      sec.setAttribute("data-cat", row.cat.id);
      sec.innerHTML =
        '<div class="media">' +
          '<img src="' + esc(it.photo || "") + '" alt="' + esc(it.name) + '" ' +
          (it.pos ? 'style="object-position:' + esc(it.pos) + '" ' : "") +
          'loading="' + (i < 2 ? "eager" : "lazy") + '" decoding="async" fetchpriority="' + (i === 0 ? "high" : "low") + '">' +
        "</div>" +
        '<div class="shade"></div>' +
        '<button class="tap-media" type="button" data-add="' + esc(it.id) + '" aria-label="أضف ' + esc(it.name) + ' للصينية"></button>' +
        '<div class="body">' +
          '<div class="kicker">' + esc(row.cat.name) +
            (it.tag ? '<span class="tag">' + esc(it.tag) + "</span>" : "") +
          "</div>" +
          '<h2 class="name">' + esc(it.name) + "</h2>" +
          '<p class="desc">' + esc(it.desc || "") + "</p>" +
          '<div class="row">' +
            '<span class="price"><b>' + num(it.price) + "</b><i>" + esc(R.currency || "جنيه") + "</i></span>" +
            (hasOptions(it) ? '<button class="detail" type="button" data-detail="' + esc(it.id) + '">تخصيص' + ICON.tune + "</button>" : "") +
          "</div>" +
        "</div>" +
        '<button class="add" type="button" data-add="' + esc(it.id) + '" aria-label="أضف ' + esc(it.name) + ' للصينية">' + ICON.plus + "</button>" +
        '<div class="next">' + ICON.up +
          (next ? "<span>التالي</span><b>" + esc(next.item.name) + "</b>" : "<b>آخر طبق</b>") +
        "</div>";
      feed.appendChild(sec);
    });

    feed.appendChild(infoPanel());
    $("hudIdx").innerHTML = "01<span>/" + pad(state.flat.length) + "</span>";
  }

  function infoPanel() {
    var el = document.createElement("article");
    el.className = "info";
    el.innerHTML =
      '<div class="info-logo">' + (R.logo || "") + "</div>" +
      "<h2>" + esc(R.name) + "</h2>" +
      '<p class="info-tag">' + esc(R.tagline || "") + "</p>" +
      '<div class="info-rows">' +
        (R.address ? "<span>" + esc(R.address) + "</span>" : "") +
        (R.hours ? "<span>" + esc(R.hours) + "</span>" : "") +
      "</div>" +
      '<button class="btn-ghost" id="qrBtn" type="button">باركود الترابيزة</button>' +
      '<details class="credits"><summary>صور الأطباق من Pexels</summary><p>' +
        R.menu.filter(function (it) { return it.credit; })
          .map(function (it) { return esc(it.credit); })
          .filter(function (v, i, a) { return a.indexOf(v) === i; })
          .join(" · ") +
      "</p></details>" +
      '<p class="info-foot">' + esc(R.name) + " · ديمو</p>";
    return el;
  }

  function markIn(i) {
    var cards = $("feed").querySelectorAll(".dish");
    if (cards[i]) cards[i].classList.add("in");
  }

  function setActive(i) {
    if (i === state.active) return;
    state.active = i;
    var row = state.flat[i];
    if (!row) return;
    $("hudCat").textContent = row.cat.name;
    $("hudIdx").innerHTML = pad(i + 1) + "<span>/" + pad(state.flat.length) + "</span>";
    var pips = $("rail").querySelectorAll("button");
    for (var k = 0; k < pips.length; k++) {
      pips[k].classList.toggle("on", pips[k].getAttribute("data-cat") === row.cat.id);
    }
    markIn(i);
    if (state.flat[i + 1]) markIn(i + 1);
  }

  function observe() {
    if (!("IntersectionObserver" in window)) return;
    var feed = $("feed");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && en.intersectionRatio >= 0.55) {
          setActive(Number(en.target.getAttribute("data-i")));
        }
      });
    }, { root: feed, threshold: [0.55, 0.75] });
    feed.querySelectorAll(".dish").forEach(function (d) { io.observe(d); });
  }

  function renderRail() {
    var rail = $("rail");
    rail.innerHTML = "";
    R.categories.forEach(function (cat) {
      var exists = R.menu.some(function (it) { return it.cat === cat.id; });
      if (!exists) return;
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-cat", cat.id);
      b.setAttribute("aria-label", cat.name);
      b.title = cat.name;
      b.innerHTML = '<span class="pip"></span>';
      b.onclick = function () { jumpCat(cat.id); };
      rail.appendChild(b);
    });
    var first = R.categories.filter(function (c) { return R.menu.some(function (it) { return it.cat === c.id; }); })[0];
    if (first) rail.querySelector('[data-cat="' + first.id + '"]').classList.add("on");
  }

  function jumpCat(catId) {
    var i = -1;
    for (var k = 0; k < state.flat.length; k++) if (state.flat[k].cat.id === catId) { i = k; break; }
    if (i < 0) return;
    var feed = $("feed");
    var card = feed.querySelector('.dish[data-i="' + i + '"]');
    if (!card) return;
    feed.scrollTo({ top: Math.max(0, card.offsetTop - 62), behavior: motionOff() ? "auto" : "smooth" });
    setActive(i);
  }

  function bindStory() {
    $("feed").addEventListener("click", function (e) {
      var add = e.target.closest("[data-add]");
      if (add) {
        var card = add.closest(".dish");
        var img = card ? card.querySelector(".media img") : null;
        addDefault(add.getAttribute("data-add"), img);
        return;
      }
      var det = e.target.closest("[data-detail]");
      if (det) { openItem(det.getAttribute("data-detail")); return; }
      if (e.target.id === "qrBtn" || e.target.closest("#qrBtn")) { openQr(); return; }
    });
    observe();
  }

  /* ---------------------------------------------------------------- التوست */

  function toast(msg, actLabel, actFn) {
    var box = $("toast"), btn = $("toastAct");
    $("toastText").textContent = msg;
    box.hidden = false;
    if (actLabel) {
      btn.hidden = false;
      btn.textContent = actLabel;
      btn.onclick = function () { box.hidden = true; if (actFn) actFn(); };
    } else {
      btn.hidden = true;
      btn.onclick = null;
    }
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { box.hidden = true; }, actLabel ? 5200 : 3400);
  }

  /* ---------------------------------------------------------------- الصينية */

  function defaultSel(it) {
    var sel = {};
    (it.options || []).forEach(function (g) {
      sel[g.id] = (g.type === "single" && g.required && g.choices.length) ? [g.choices[0].id] : [];
    });
    return sel;
  }

  function pushLine(it, sel, qty) {
    var base = priceOf(it), q = validQty(qty);
    if (base === null || q === null) return null;

    var opts = [], extra = 0;
    (it.options || []).forEach(function (g) {
      (sel[g.id] || []).forEach(function (cid) {
        var ch = null;
        for (var i = 0; i < g.choices.length; i++) if (g.choices[i].id === cid) ch = g.choices[i];
        if (!ch) return;
        opts.push(ch.label);
        extra += priceOf(ch) || 0;
      });
    });

    var key = it.id + "|" + Object.keys(sel).sort().map(function (k) {
      return (sel[k] || []).slice().sort().join(",");
    }).join("|");

    var found = null;
    for (var i = 0; i < state.cart.length; i++) if (state.cart[i].key === key) found = state.cart[i];
    if (found) { found.qty = validQty(found.qty + q) || found.qty; return found; }

    var line = { key: key, id: it.id, name: it.name, opts: opts, unit: base + extra, qty: q };
    state.cart.push(line);
    return line;
  }

  function addDefault(id, imgEl) {
    var it = itemById(id);
    if (!it) return;
    var line = pushLine(it, defaultSel(it), 1);
    if (!line) return;
    flyToTray(imgEl);
    saveCart();
    toast("أضفت " + it.name + " · " + money(line.unit), "تعديل", function () { openItem(it.id); });
  }

  // الطبق بيطير من الكارت للصينية. صورة واحدة بتتحرك بـ transform وبس.
  function flyToTray(imgEl) {
    var tray = $("tray");
    tray.classList.remove("bump");
    if (tray.offsetWidth) tray.classList.add("bump");
    if (motionOff() || !imgEl || !imgEl.getBoundingClientRect) return;

    var from = imgEl.getBoundingClientRect();
    var to = $("trayThumbs").getBoundingClientRect();
    if (!from.width || !to.width) return;

    var fly = document.createElement("img");
    fly.src = imgEl.currentSrc || imgEl.src;
    fly.alt = "";
    fly.className = "fly";
    fly.style.left = from.left + "px";
    fly.style.top = from.top + "px";
    fly.style.width = from.width + "px";
    fly.style.height = from.height + "px";
    document.body.appendChild(fly);

    var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
    var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
    var anim = fly.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1, borderRadius: "26px" },
      { transform: "translate(" + (dx * 0.55).toFixed(1) + "px," + (dy * 0.55 - 24).toFixed(1) + "px) scale(.42)", opacity: .95, borderRadius: "40px", offset: .6 },
      { transform: "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(.08)", opacity: 0, borderRadius: "50%" }
    ], { duration: 480, easing: "cubic-bezier(.2,.7,.2,1)" });
    anim.onfinish = function () { fly.remove(); };
  }

  function saveCart() {
    store(cartKey(), state.cart);
    renderTray();
    if (!$("cartSheet").hidden) renderCart();
  }

  function cartKey() { return "rm-cart-" + state.code + "-" + state.table.token; }
  function orderKey() { return "rm-order-" + state.code + "-" + state.table.token; }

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

  function loadOrder() {
    var saved = store(orderKey());
    if (!saved || typeof saved.id !== "string") return null;
    if (!saved.table || asInt(saved.table.number) !== state.table.number) return null;
    if (STATUS_ORDER.indexOf(saved.status) < 0) saved.status = "new";
    return saved;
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

  // الإجمالي في الصينية بيعدّ لفوق بدل ما ينط للرقم الجديد
  var trayShown = 0, trayRaf = 0;
  function countTrayTo(target) {
    cancelAnimationFrame(trayRaf);
    var from = trayShown;
    trayShown = target;
    if (motionOff() || !from || Math.abs(target - from) < 1) {
      $("trayTotal").textContent = money(target);
      return;
    }
    var t0 = performance.now(), dur = 460;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      $("trayTotal").textContent = money(Math.round(from + (target - from) * eased));
      if (k < 1) trayRaf = requestAnimationFrame(step);
    }
    trayRaf = requestAnimationFrame(step);
  }

  function renderTray() {
    var tray = $("tray");
    var count = cartCount();

    if (count) {
      tray.classList.remove("empty");
      countTrayTo(cartSubtotal() + deliveryFee());
      $("trayCount").textContent = count === 1 ? "صنف واحد في الصينية" : count + " أصناف في الصينية";
      $("trayGo").textContent = "السلة";
      $("trayThumbs").innerHTML = state.cart.slice(-3).reverse().map(function (l) {
        var it = itemById(l.id);
        return it && it.photo ? '<img src="' + esc(it.photo) + '" alt="">' : "";
      }).join("");
      return;
    }

    $("trayThumbs").innerHTML = "";
    trayShown = 0;

    if (state.order && state.order.status !== "done") {
      var t = (STATUS_TEXT[state.order.status] || STATUS_TEXT.new).title;
      tray.classList.remove("empty");
      $("trayTotal").textContent = "طلبك " + t;
      $("trayCount").textContent = state.order.id + " · تابع الطلب";
      $("trayGo").textContent = "تابع";
      return;
    }

    tray.classList.add("empty");
    $("trayTotal").textContent = "الصينية فاضية";
    $("trayCount").textContent = "دوس + على أي طبق";
    $("trayGo").textContent = "السلة";
  }

  /* ---------------------------------------------------------------- تخصيص صنف */

  function openItem(id) {
    var it = itemById(id);
    if (!it) return;
    state.draft = { item: it, qty: 1, sel: defaultSel(it) };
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
    $("itemPhoto").innerHTML = it.photo ? '<img src="' + esc(it.photo) + '" alt="' + esc(it.name) + '">' : "";

    var html = '<div class="item-head"><h2 id="itemName">' + esc(it.name) + "</h2>" +
      '<span class="p">' + num(it.price) + "<i>" + esc(R.currency || "جنيه") + "</i></span></div>" +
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
        var cur = (d.sel[gid] || []).slice();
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
    $("addBtn").textContent = "أضف للصينية · " + money(draftUnitPrice() * d.qty);
  }

  function setQty(value) {
    var qty = validQty(value);
    if (qty === null) return;
    state.draft.qty = qty;
    renderItem();
  }

  function addToCart() {
    var d = state.draft;
    if (!d) return;
    var line = pushLine(d.item, d.sel, d.qty);
    if (!line) return;
    saveCart();
    closeSheet("itemSheet");
    toast("أضفت " + d.item.name + " · " + money(line.unit * d.qty));
  }

  /* ---------------------------------------------------------------- السلة */

  function renderCart() {
    var box = $("cartLines");
    if (!state.cart.length) {
      box.innerHTML = '<p class="muted" style="padding:12px 0">السلة فاضية. اختار من المنيو الأول.</p>';
    } else {
      box.innerHTML = state.cart.map(function (l, i) {
        var it = itemById(l.id);
        var photo = it && it.photo ? '<img src="' + esc(it.photo) + '" alt="">' : "";
        return '<div class="line" style="--i:' + i + '">' + photo + '<div class="line-main">' +
          '<div class="line-top">' +
            '<div class="line-name">' + esc(l.name) + "</div>" +
            '<div class="line-price">' + money(l.unit * l.qty) + "</div>" +
          "</div>" +
          (l.opts.length ? '<div class="line-opts">' + esc(l.opts.join(" · ")) + "</div>" : "") +
          '<div class="line-ctl">' +
            '<button type="button" data-act="minus" data-i="' + i + '" aria-label="تقليل">−</button>' +
            '<span class="n">' + l.qty + "</span>" +
            '<button type="button" data-act="plus" data-i="' + i + '" aria-label="زيادة">+</button>' +
            '<button type="button" class="line-del" data-act="del" data-i="' + i + '">حذف</button>' +
          "</div></div></div>";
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
        if (!state.cart[i]) return;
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
        '<div style="margin-top:8px;font-size:12px">بعد التحويل اكتب رقم العملية تحت (اختياري) والمطبخ يتأكد قبل ما يجهز.</div>' +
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

    Orders.placeOrder(order);
    state.order = order;
    store(orderKey(), order);

    state.cart = [];
    state.payRef = "";
    saveCart();
    closeSheet("cartSheet");
    renderSent();
    openSheet("sentSheet");
  }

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
        "<div><span>التوصيل</span><span>" + (o.fee ? money(o.fee) : "مجانًا") + "</span></div>" +
        '<div class="grand"><span>الإجمالي</span><span>' + money(o.total) + "</span></div>" +
        "<div><span>الدفع</span><span>" + esc(o.payment.label) + "</span></div>" +
      "</div>" +
      '<p class="muted" style="margin-top:12px">لو حصل تأخير، كلم الجرسون وقول له رقم الطلب.</p>';
  }

  /* ---------------------------------------------------------------- الشيتات */

  function openSheet(id) {
    $("toast").hidden = true;
    clearTimeout(state.toastTimer);
    if (id === "cartSheet") {
      var lines = $("cartLines");
      lines.classList.remove("anim");
      void lines.offsetWidth;
      lines.classList.add("anim");
      setTimeout(function () { lines.classList.remove("anim"); }, 1100);
    }
    $(id).hidden = false;
    document.body.classList.add("locked");
  }
  function closeSheet(id) {
    $(id).hidden = true;
    if (!document.querySelector(".sheet-wrap:not([hidden])")) document.body.classList.remove("locked");
  }

  function openQr() {
    var url = tableUrl();
    $("qrUrl").textContent = url;
    makeQr($("qrBox"), url);
    openSheet("qrSheet");
  }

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
    $("sendBtn").onclick = sendOrder;
    $("newOrderBtn").onclick = function () { closeSheet("sentSheet"); };

    $("trayBtn").onclick = function () {
      if (cartCount()) { renderCart(); openSheet("cartSheet"); return; }
      if (state.order && state.order.status !== "done") { renderSent(); openSheet("sentSheet"); return; }
      toast("دوس على + على أي طبق عشان يطير في الصينية.");
    };
  }

  /* ---------------------------------------------------------------- اللحظي */

  // كل الطلبات بتعدي من Orders (orders.js) — ده المكان الوحيد اللي بيكلم الشبكة.
  function connect() {
    if (!window.Orders) return;
    var joined = Orders.connect({
      code: state.code,
      role: "client",
      onState: onConnState,
      onStatus: onStatusUpdate
    });
    if (!joined) onConnState("invalid", "invalid");
  }

  function onConnState(stateName, mode) {
    state.mode = mode;
    var chip = $("hudStatus");
    var txt = $("hudStatusText");
    chip.className = "hud-status";

    if (stateName === "invalid") {
      chip.hidden = false; chip.classList.add("offline");
      txt.textContent = "كود الربط مش مظبوط";
      return;
    }
    if (stateName === "online") { chip.hidden = true; return; }

    chip.hidden = false;
    if (stateName === "local") { txt.textContent = "وضع تجريبي"; chip.classList.add("online"); }
    else if (stateName === "offline") { txt.textContent = "النت قطع"; chip.classList.add("offline"); }
    else { txt.textContent = "بيتصل"; }
  }

  function onStatusUpdate(msg) {
    if (!state.order || typeof msg.id !== "string" || msg.id !== state.order.id) return;
    if (STATUS_ORDER.indexOf(msg.status) < 0) return;
    state.order.status = msg.status;
    store(orderKey(), state.order);
    if (!$("sentSheet").hidden) renderSent();
    renderTray();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
