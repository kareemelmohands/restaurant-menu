// ============================================================================
// الطلبات: نقطة واحدة بس للقراءة والكتابة.
//
// صفحة العميل وشاشة المطبخ مابيكلموش الشبكة بنفسهم — بينادوا على الدوال اللي هنا:
//   Orders.connect({ code, role, onOrder, onStatus, onState })
//   Orders.placeOrder(order)          // العميل بيبعت طلب
//   Orders.placeStatus(id, status)    // المطبخ بيغيّر حالة طلب
//   Orders.disconnect()
//   Orders.transport()                // "mqtt" | "local" | "firebase"
//
// النقل الحالي: MQTT عام (realtime.js) وبيرجع لوضع محلي بين تابات نفس الجهاز.
// عايز تشغّل Firebase Realtime Database؟ (1) حط window.FIREBASE_CONFIG قبل الملف ده
// في index.html و kitchen.html، و (2) حمّل سكربتات Firebase في الصفحتين.
// مفيش أي إعداد أو نسخة SDK مكتوبة هنا، ومفيش أي طلب من النت غير لما تحط الإعداد بنفسك.
// ============================================================================

window.Orders = (function () {
  var config = window.FIREBASE_CONFIG || null;

  var transport = null;        // "mqtt" | "local" | "firebase"
  var handlers = {};
  var code = null;
  var role = null;
  var db = null;

  function cleanCode(value) {
    var text = String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    return text.length >= 4 && text.length <= 40 ? text : null;
  }

  function emit(state, mode) {
    if (handlers.onState) handlers.onState(state, mode || transport);
  }

  function connect(opts) {
    opts = opts || {};
    handlers = { onOrder: opts.onOrder, onStatus: opts.onStatus, onState: opts.onState };
    role = opts.role === "kitchen" ? "kitchen" : "client";

    code = cleanCode(opts.code);
    if (!code) { transport = null; emit("invalid"); return null; }

    if (config && config.databaseURL) startFirebase();
    else startRealtime();
    return code;
  }

  /* ------------------------------------------------ النقل الافتراضي: MQTT */

  function startRealtime() {
    transport = "mqtt";
    if (!window.Realtime) { transport = "local"; emit("local", "local"); return; }

    var joined = window.Realtime.connect({
      code: code,
      role: role,
      onState: function (name, mode) {
        transport = mode === "local" ? "local" : "mqtt";
        emit(name, transport);
      },
      onOrder: function (msg) { if (handlers.onOrder) handlers.onOrder(msg); },
      onStatus: function (msg) { if (handlers.onStatus) handlers.onStatus(msg); }
    });
    if (!joined) { transport = "local"; emit("invalid"); }
  }

  /* ------------------------------------- النقل البديل: Firebase RTDB
     المسار:  orders/<code>/<orderId>   و   status/<code>/<orderId>
     وكل طلب بيتكتب بـ id بتاعه، فلو وصل مرتين بيتحط مكان نفسه. */

  function startFirebase() {
    transport = "firebase";
    if (!window.firebase || !window.firebase.database) {
      // الإعداد موجود بس السكربتات مش محمّلة — منكسرش الصفحة، بنرجع للنقل العادي
      if (window.console) window.console.warn("Orders: FIREBASE_CONFIG موجود بس سكربت Firebase مش محمّل. رجوع للنقل الافتراضي.");
      startRealtime();
      return;
    }
    emit("connecting", "firebase");
    try {
      if (!window.firebase.apps || !window.firebase.apps.length) window.firebase.initializeApp(config);
      db = window.firebase.database();

      db.ref("orders/" + code).on("child_added", function (snap) {
        var value = snap.val();
        if (value && handlers.onOrder) handlers.onOrder(value);
      });
      db.ref("status/" + code).on("child_changed", function (snap) {
        var value = snap.val();
        if (value && handlers.onStatus) handlers.onStatus(value);
      });

      emit("online", "firebase");
    } catch (e) {
      if (window.console) window.console.warn("Orders: Firebase وقع في البداية، رجوع للنقل الافتراضي.", e);
      db = null;
      startRealtime();
    }
  }

  /* ------------------------------------------------ الكتابة */

  function placeOrder(order) {
    if (!order || typeof order.id !== "string" || !order.id) return false;
    order.type = "order";
    order.code = code;

    if (transport === "firebase" && db) {
      db.ref("orders/" + code + "/" + order.id).set(order);
      return true;
    }
    if (window.Realtime) { window.Realtime.sendOrder(order); return true; }
    return false;
  }

  function placeStatus(id, status) {
    if (typeof id !== "string" || !id) return false;

    if (transport === "firebase" && db) {
      db.ref("status/" + code + "/" + id).set({
        type: "status", id: id, status: status, at: new Date().toISOString()
      });
      return true;
    }
    if (window.Realtime) { window.Realtime.sendStatus(id, status); return true; }
    return false;
  }

  function disconnect() {
    if (window.Realtime) window.Realtime.disconnect();
    if (db) { try { db.ref().off(); } catch (e) {} }
    db = null;
    transport = null;
  }

  return {
    connect: connect,
    placeOrder: placeOrder,
    placeStatus: placeStatus,
    disconnect: disconnect,
    transport: function () { return transport; },
    code: function () { return code; }
  };
})();
