// كل إعدادات الاتصال اللحظي هنا. غيّر السيرفر أو البادئة من الكائن ده.

window.RT_CONFIG = {
  provider: "auto",

  // بروكر MQTT عام مجاني من غير حساب ولا كارت (HiveMQ public broker)
  brokerUrl: "wss://broker.hivemq.com:8884/mqtt",

  // بادئة الموضوعات (topics) — غيّرها لو استخدمت بروكر تاني
  topicPrefix: "restomenu",

  connectTimeoutMs: 9000,
  reconnectMs: 3000
};

window.Realtime = (function () {
  var mode = "idle";        // idle | connecting | mqtt | local
  var code = null;
  var role = null;          // "client" | "kitchen"
  var handlers = {};
  var client = null;
  var bc = null;
  var queue = [];
  var connectedOnce = false;

  // الكود بيروح جوه اسم الموضوع، فأي حرف غريب ممكن يودينا لقناة تانية.
  function cleanCode(value) {
    var text = String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    return text.length >= 4 && text.length <= 40 ? text : null;
  }

  function topics() {
    var base = RT_CONFIG.topicPrefix + "/" + code;
    return { orders: base + "/orders", status: base + "/status" };
  }

  function emit(state) {
    if (handlers.onState) handlers.onState(state, mode);
  }

  function handle(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === "order" && handlers.onOrder) handlers.onOrder(msg);
    if (msg.type === "status" && handlers.onStatus) handlers.onStatus(msg);
  }

  function parse(payload) {
    try { return JSON.parse(payload); } catch (e) { return null; }
  }

  function startLocal() {
    if (mode === "local") return;
    mode = "local";
    try {
      bc = new BroadcastChannel("rm-" + code);
      bc.onmessage = function (e) { handle(e.data); };
    } catch (e) { bc = null; }
    emit("local");
    flush();
  }

  function startMqtt() {
    if (!window.mqtt) { startLocal(); return; }
    mode = "connecting";
    emit("connecting");

    var t = topics();
    var timer = setTimeout(function () {
      if (!connectedOnce) {
        try { if (client) client.end(true); } catch (e) {}
        client = null;
        startLocal();
      }
    }, RT_CONFIG.connectTimeoutMs);

    try {
      client = window.mqtt.connect(RT_CONFIG.brokerUrl, {
        clientId: "rm-" + role + "-" + Math.random().toString(16).slice(2, 10),
        clean: true,
        protocolVersion: 4,
        connectTimeout: RT_CONFIG.connectTimeoutMs,
        reconnectPeriod: RT_CONFIG.reconnectMs,
        keepalive: 30
      });
    } catch (e) { clearTimeout(timer); startLocal(); return; }

    client.on("connect", function () {
      connectedOnce = true;
      clearTimeout(timer);
      mode = "mqtt";
      client.subscribe([t.orders, t.status], { qos: 0 });
      emit("online");
      flush();
    });

    client.on("message", function (topic, payload) {
      var msg = parse(payload.toString());
      if (!msg) return;
      if (msg.role === role) return;      // مفيش لزوم نقرا رسايلنا
      handle(msg);
    });

    client.on("error", function () { /* الإعادة بتتظبط لوحدها */ });
    client.on("close", function () { if (connectedOnce) emit("offline"); });
    client.on("reconnect", function () { if (connectedOnce) emit("connecting"); });
  }

  function flush() {
    while (queue.length) publish(queue.shift());
  }

  function publish(msg) {
    if (mode === "idle" || mode === "connecting") { queue.push(msg); return; }
    msg.role = role;
    var t = topics();
    var topic = msg.type === "status" ? t.status : t.orders;
    var text = JSON.stringify(msg);
    if (mode === "mqtt" && client && client.connected) {
      client.publish(topic, text, { qos: 0, retain: false });
    } else if (bc) {
      bc.postMessage(msg);
    }
  }

  return {
    connect: function (opts) {
      opts = opts || {};
      handlers = opts;
      code = cleanCode(opts.code);
      role = opts.role === "kitchen" ? "kitchen" : "client";
      connectedOnce = false;
      if (!code) { mode = "invalid"; emit("invalid"); return null; }
      var provider = (opts.provider || RT_CONFIG.provider || "auto").toLowerCase();
      if (provider === "local") startLocal();
      else if (provider === "mqtt") startMqtt();
      else startMqtt();
      return code;
    },
    sendOrder: function (order) {
      order.type = "order";
      order.code = code;
      order.at = order.at || new Date().toISOString();
      publish(order);
    },
    sendStatus: function (id, status) {
      publish({ type: "status", id: id, status: status, at: new Date().toISOString() });
    },
    code: function () { return code; },
    mode: function () { return mode; },
    disconnect: function () {
      try { if (client) client.end(true); } catch (e) {}
      try { if (bc) bc.close(); } catch (e) {}
      mode = "idle"; client = null; bc = null;
    }
  };
})();
