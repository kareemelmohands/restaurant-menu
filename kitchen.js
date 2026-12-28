// شاشة المطبخ: بتستقبل الطلبات على نفس كود الربط، وبتغيّر حالة كل طلب.
(function () {
  var R = window.RESTAURANT;
  var $ = function (id) { return document.getElementById(id); };

  var STATUS_ORDER = ["new", "preparing", "done"];
  var state = { code: null, orders: [], sound: true, mode: "idle" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return Number(n).toLocaleString("en-US") + " " + (R.currency || "جنيه"); }
  function timeStr(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var h = d.getHours(), m = ("0" + d.getMinutes()).slice(-2), ap = h < 12 ? "ص" : "م";
    h = h % 12 || 12;
    return h + ":" + m + " " + ap;
  }
  function cleanCode(value) {
    var text = String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    return text.length >= 4 && text.length <= 40 ? text : null;
  }

  function asInt(value) {
    var n = Number(value);
    return Number.isFinite(n) && Math.floor(n) === n ? n : null;
  }

  // الطلب اللي جاي من الشبكة بنفحصه قبل ما يتحفظ. اللي مش سليم بيترمي.
  function cleanOrder(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (typeof raw.id !== "string" || !raw.id) return null;
    if (!Array.isArray(raw.items) || !raw.items.length) return null;

    var total = Number(raw.total);
    if (!Number.isFinite(total) || total < 0) return null;

    var items = [];
    for (var i = 0; i < raw.items.length; i++) {
      var it = raw.items[i];
      if (!it || typeof it.name !== "string") return null;
      var qty = asInt(it.qty);
      if (qty === null || qty < 1) return null;
      var lineTotal = Number(it.total);
      items.push({
        name: it.name,
        opts: Array.isArray(it.opts) ? it.opts.filter(function (o) { return typeof o === "string"; }) : [],
        qty: qty,
        total: Number.isFinite(lineTotal) && lineTotal >= 0 ? lineTotal : 0
      });
    }

    // رقم الترابيزة لو مش رقم صحيح بنسيبها null، وبنوريها في الشاشة كتحذير
    var tableNumber = raw.table ? asInt(raw.table.number) : null;
    var customer = raw.customer && typeof raw.customer === "object" ? raw.customer : {};

    return {
      id: raw.id,
      at: typeof raw.at === "string" ? raw.at : new Date().toISOString(),
      table: tableNumber !== null && tableNumber > 0 ? { number: tableNumber } : null,
      items: items,
      total: total,
      payment: {
        method: raw.payment && raw.payment.method ? String(raw.payment.method) : "cash",
        label: raw.payment && raw.payment.label ? String(raw.payment.label) : "كاش",
        ref: raw.payment && raw.payment.ref ? String(raw.payment.ref).slice(0, 40) : ""
      },
      customer: {
        name: typeof customer.name === "string" ? customer.name : "",
        phone: typeof customer.phone === "string" ? customer.phone : "",
        address: typeof customer.address === "string" ? customer.address : "",
        notes: typeof customer.notes === "string" ? customer.notes : ""
      },
      status: STATUS_ORDER.indexOf(raw.status) > -1 ? raw.status : "new"
    };
  }

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }

  function init() {
    $("setupLogo").innerHTML = R.logo || "";
    $("kLogo").innerHTML = R.logo || "";
    $("kName").textContent = R.name;

    var params = new URLSearchParams(location.search);
    var saved = store("rm-kitchen-code");
    var code = cleanCode(params.get("c")) || cleanCode(saved) || "";
    $("codeInput").value = code || (typeof R.linkCode === "string" ? R.linkCode : "");
    $("codeEdit").value = $("codeInput").value;

    if (code) start(code);
    else $("setup").hidden = false;

    $("startBtn").onclick = function () {
      var v = cleanCode($("codeInput").value);
      if (!v) {
        $("setupErr").hidden = false;
        $("setupErr").textContent = "الكود لازم حروف وأرقام إنجليزي، 4 حروف على الأقل.";
        return;
      }
      $("setupErr").hidden = true;
      start(v);
    };
    $("soundBtn").onclick = function () {
      state.sound = !state.sound;
      $("soundBtn").textContent = "الصوت: " + (state.sound ? "شغال" : "مقفول");
    };
    $("codeBtn").onclick = function () {
      $("codeEdit").value = state.code || "";
      $("codeSheet").hidden = false;
    };
    $("codeSave").onclick = function () {
      var v = cleanCode($("codeEdit").value);
      if (!v) return;
      $("codeSheet").hidden = true;
      Orders.disconnect();
      state.orders = [];
      start(v);
    };
    $("clearDone").onclick = function () {
      state.orders = state.orders.filter(function (o) { return o.status !== "done"; });
      save(); render();
    };
    document.querySelectorAll("[data-close]").forEach(function (el) {
      el.onclick = function () { $("codeSheet").hidden = true; };
    });
  }

  function start(code) {
    state.code = code;
    store("rm-kitchen-code", code);
    $("setup").hidden = true;
    $("kMain").hidden = false;
    state.orders = loadOrders(code);
    render();

    // كل الطلبات بتعدي من Orders (orders.js) — نفس النقطة اللي صفحة العميل بتستخدمها.
    Orders.connect({
      code: code,
      role: "kitchen",
      onState: onConnState,
      onOrder: onOrder
    });
  }

  function onConnState(name, mode) {
    state.mode = mode;
    var bar = $("kConn");
    bar.hidden = false;
    if (name === "invalid") {
      bar.className = "conn offline";
      $("kConnText").textContent = "كود الربط مش مظبوط. اكتب كود فيه حروف وأرقام إنجليزي.";
      return;
    }
    if (name === "online") { bar.className = "conn online"; $("kConnText").textContent = "متصل — الطلبات بتوصل لحظيًا (كود " + state.code + ")"; }
    else if (name === "local") { bar.className = "conn local"; $("kConnText").textContent = "وضع محلي: بيستقبل من تابات نفس الجهاز بس (كود " + state.code + ")"; }
    else if (name === "offline") { bar.className = "conn offline"; $("kConnText").textContent = "النت قطع — بجرّب أرجع الاتصال"; }
    else { bar.className = "conn"; $("kConnText").textContent = "بيحاول يتصل…"; }
  }

  // نفس الطلب ممكن يوصل أكتر من مرة، فبنتأكد من الرقم الأول.
  function onOrder(raw) {
    var order = cleanOrder(raw);
    if (!order) return;
    for (var i = 0; i < state.orders.length; i++) if (state.orders[i].id === order.id) return;
    order.fresh = true;
    state.orders.unshift(order);
    save();
    render();
    beep();
    setTimeout(function () { order.fresh = false; }, 1600);
  }

  function loadOrders(code) {
    var saved = store("rm-kitchen-orders-" + code);
    if (!Array.isArray(saved)) return [];
    var orders = [];
    for (var i = 0; i < saved.length; i++) {
      var order = cleanOrder(saved[i]);
      if (order) orders.push(order);
    }
    return orders;
  }

  function save() {
    store("rm-kitchen-orders-" + state.code, state.orders);
  }

  function beep() {
    if (!state.sound) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx(), o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = "sine"; o.frequency.value = 880; g.gain.value = 0.12;
      o.start();
      o.frequency.setValueAtTime(1180, ctx.currentTime + 0.16);
      setTimeout(function () { try { o.stop(); ctx.close(); } catch (e) {} }, 460);
    } catch (e) {}
  }

  function render() {
    var groups = { new: [], preparing: [], done: [] };
    state.orders.forEach(function (o) { (groups[o.status] || groups.new).push(o); });

    $("cntNew").textContent = groups.new.length;
    $("cntPreparing").textContent = groups.preparing.length;
    $("cntDone").textContent = groups.done.length;

    var total = state.orders.reduce(function (s, o) { return s + (o.total || 0); }, 0);
    $("kStats").innerHTML =
      '<div class="stat"><b>' + state.orders.length + "</b><span>طلب النهاردة</span></div>" +
      '<div class="stat"><b>' + groups.new.length + "</b><span>مستني يبدأ</span></div>" +
      '<div class="stat"><b>' + money(total) + "</b><span>إجمالي الطلبات</span></div>";

    ["new", "preparing", "done"].forEach(function (st) {
      var box = $("col" + st.charAt(0).toUpperCase() + st.slice(1));
      if (!groups[st].length) {
        box.innerHTML = '<p class="empty">' + (st === "new" ? "مفيش طلبات جديدة" : st === "preparing" ? "مفيش حاجة بتتحضر" : "مفيش طلبات خلصت") + "</p>";
        return;
      }
      box.innerHTML = groups[st].map(cardHtml).join("");
      box.querySelectorAll("[data-advance]").forEach(function (b) {
        b.onclick = function () { advance(b.getAttribute("data-advance"), b.getAttribute("data-to")); };
      });
    });
  }

  function cardHtml(o) {
    var items = (o.items || []).map(function (it) {
      return '<div class="o-item"><span class="q">' + esc(it.qty) + "×</span>" +
        '<span class="n">' + esc(it.name) +
        (it.opts && it.opts.length ? '<div class="o-opts">' + esc(it.opts.join(" · ")) + "</div>" : "") +
        "</span><span class=\"p\">" + money(it.total) + "</span></div>";
    }).join("");

    var payClass = o.payment && o.payment.method !== "cash" ? "pay-tag wallet" : "pay-tag";
    var payText = (o.payment && o.payment.label) || "كاش";
    if (o.payment && o.payment.ref) payText += " · عملية " + o.payment.ref;

    var cust = [];
    if (o.customer && o.customer.name) cust.push(esc(o.customer.name));
    if (o.customer && o.customer.phone) cust.push(esc(o.customer.phone));
    if (o.customer && o.customer.address) cust.push(esc(o.customer.address));

    var btn = "";
    if (o.status === "new") btn = '<button data-advance="' + esc(o.id) + '" data-to="preparing">ابدأ التحضير</button>';
    else if (o.status === "preparing") btn = '<button data-advance="' + esc(o.id) + '" data-to="done">تم التسليم</button>';

    return '<article class="order' + (o.fresh ? " fresh" : "") + '" data-status="' + esc(o.status) + '">' +
      '<div class="o-head"><span class="o-table' + (o.table ? "" : " bad") + '">' +
      (o.table ? "ترابيزة " + esc(o.table.number) : "ترابيزة غير معروفة") + "</span>" +
      '<span class="o-id">' + esc(o.id) + "</span>" +
      '<span class="o-time">' + esc(timeStr(o.at)) + "</span></div>" +
      '<div class="o-items">' + items + "</div>" +
      '<div class="o-foot"><span>الإجمالي</span><b>' + money(o.total) + "</b></div>" +
      '<div class="o-meta"><span class="' + payClass + '">' + esc(payText) + "</span>" +
      (cust.length ? '<span class="cust">' + cust.join(" · ") + "</span>" : "") + "</div>" +
      (o.customer && o.customer.notes ? '<p class="o-notes">' + esc(o.customer.notes) + "</p>" : "") +
      (btn ? '<div class="o-actions">' + btn + "</div>" : "") +
      "</article>";
  }

  function advance(id, to) {
    if (STATUS_ORDER.indexOf(to) < 0) return;
    for (var i = 0; i < state.orders.length; i++) {
      var order = state.orders[i];
      if (order.id !== id) continue;
      if (STATUS_ORDER.indexOf(order.status) + 1 !== STATUS_ORDER.indexOf(to)) return;
      order.status = to;
      Orders.placeStatus(id, to);
    }
    save();
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
