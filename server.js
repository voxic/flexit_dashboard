require('dotenv').config();

const express = require('express');
const { WebSocketServer } = require('ws');
const mqtt = require('mqtt');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// ── Config (override with env vars) ──────────────────────────────────────────
const CONFIG = {
  mqttUrl:     process.env.MQTT_URL      || 'mqtt://10.0.0.22:1883',
  mqttUser:    process.env.MQTT_USER     || '',
  mqttPass:    process.env.MQTT_PASS     || '',
  mqttTopic:   process.env.MQTT_TOPIC    || 'flexit/800150-001333/state',
  httpPort:    process.env.PORT          || 3000,
  httpsPort:   process.env.HTTPS_PORT    || 3443,
  sslKeyPath:  process.env.SSL_KEY_PATH  || null,
  sslCertPath: process.env.SSL_CERT_PATH || null,
};

const HTTPS_ENABLED = CONFIG.sslKeyPath && CONFIG.sslCertPath;

console.log('┌─────────────────────────────────────────┐');
console.log('│   Flexit Nordic Dashboard Server        │');
console.log('└─────────────────────────────────────────┘');
console.log(`  MQTT   → ${CONFIG.mqttUrl}`);
console.log(`  Topic  → ${CONFIG.mqttTopic}`);
console.log(
  `  HTTP   → http://localhost:${CONFIG.httpPort}` +
  (HTTPS_ENABLED ? '  (redirecting to HTTPS)' : '')
);
if (HTTPS_ENABLED) {
  console.log(`  HTTPS  → https://localhost:${CONFIG.httpsPort}`);
  console.log(`  Certs  → key: ${CONFIG.sslKeyPath}, cert: ${CONFIG.sslCertPath}`);
}
console.log('');

// ── Express app (serves the dashboard) ───────────────────────────────────────
const app = express();
app.use(express.static(path.join(__dirname, 'public')));

// ── HTTP / HTTPS server setup ────────────────────────────────────────────────
let wsServerHost;

if (HTTPS_ENABLED) {
  let httpsOptions;
  try {
    httpsOptions = {
      key: fs.readFileSync(CONFIG.sslKeyPath),
      cert: fs.readFileSync(CONFIG.sslCertPath),
    };
  } catch (err) {
    console.error('[HTTPS] Failed to read SSL key/cert, falling back to HTTP only:', err.message);
  }

  if (httpsOptions) {
    const httpsServer = https.createServer(httpsOptions, app);
    wsServerHost = httpsServer;

    // Plain HTTP server: only redirects to HTTPS
    const redirectApp = express();
    redirectApp.use((req, res) => {
      const host = (req.headers.host || '').split(':')[0] || 'localhost';
      res.redirect(301, `https://${host}:${CONFIG.httpsPort}${req.url}`);
    });
    const httpRedirectServer = http.createServer(redirectApp);

    httpRedirectServer.listen(CONFIG.httpPort, () => {
      console.log(
        `[HTTP] Redirecting http://localhost:${CONFIG.httpPort} -> https://localhost:${CONFIG.httpsPort}`
      );
    });

    httpsServer.listen(CONFIG.httpsPort, () => {
      console.log(`[HTTPS] Listening on https://localhost:${CONFIG.httpsPort}`);
    });
  }
}

if (!wsServerHost) {
  const httpServer = http.createServer(app);
  wsServerHost = httpServer;
  httpServer.listen(CONFIG.httpPort, () => {
    console.log(`[HTTP] Listening on http://localhost:${CONFIG.httpPort}`);
  });
}

// ── WebSocket server (attached to main HTTP/HTTPS server) ────────────────────
const wss = new WebSocketServer({ server: wsServerHost });
let lastPayload = null;

function broadcast(data) {
  const msg = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(msg);
  });
}

wss.on('connection', (ws) => {
  console.log(`[WS] Client connected  (total: ${wss.clients.size})`);
  // Send last known state immediately on connect
  if (lastPayload) {
    ws.send(JSON.stringify({ type: 'state', payload: lastPayload }));
  } else {
    ws.send(JSON.stringify({ type: 'waiting' }));
  }
  ws.on('close', () => {
    console.log(`[WS] Client disconnected (total: ${wss.clients.size})`);
  });
});

// ── MQTT ──────────────────────────────────────────────────────────────────────
const mqttOpts = { reconnectPeriod: 3000 };
if (CONFIG.mqttUser) mqttOpts.username = CONFIG.mqttUser;
if (CONFIG.mqttPass) mqttOpts.password = CONFIG.mqttPass;

const mqttClient = mqtt.connect(CONFIG.mqttUrl, mqttOpts);

mqttClient.on('connect', () => {
  console.log(`[MQTT] Connected → subscribing to "${CONFIG.mqttTopic}"`);
  mqttClient.subscribe(CONFIG.mqttTopic, { qos: 1 }, (err) => {
    if (err) console.error('[MQTT] Subscribe error:', err);
    else     console.log(`[MQTT] Subscribed ✓`);
  });
});

mqttClient.on('message', (topic, raw) => {
  try {
    const payload = JSON.parse(raw.toString());
    lastPayload = payload;
    console.log(`[MQTT] Message received — mode: ${payload?.climate?.hvac_mode}, extract: ${payload?.sensors?.extract_air_temperature}°C`);
    broadcast({ type: 'state', payload });
  } catch (e) {
    console.error('[MQTT] Parse error:', e.message);
  }
});

mqttClient.on('error',      (e) => console.error('[MQTT] Error:', e.message));
mqttClient.on('reconnect',  ()  => console.log('[MQTT] Reconnecting...'));
mqttClient.on('offline',    ()  => console.log('[MQTT] Offline'));

// ── Chrome DevTools optional config (avoids 404 + CSP noise in console) ───────
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  res.status(200).json({});
});

// ── REST endpoint to check status ─────────────────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({
    mqtt:      mqttClient.connected ? 'connected' : 'disconnected',
    clients:   wss.clients.size,
    lastSeen:  lastPayload ? new Date().toISOString() : null,
    topic:     CONFIG.mqttTopic,
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(CONFIG.httpPort, () => {
  console.log(`[HTTP] Listening on http://localhost:${CONFIG.httpPort}`);
});
