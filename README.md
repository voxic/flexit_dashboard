# Flexit Nordic — Live Dashboard

A standalone Node.js server that subscribes to your Flexit Nordic MQTT topic
and streams live data to a browser dashboard over WebSocket.

## Architecture

```
Flexit device
     │ MQTT publish
     ▼
 MQTT Broker  ──────────────────────────────┐
                                            │
  [server.js]                               │
    mqtt.subscribe()  ◄────────────────────┘
    wss.broadcast()   ──────► Browser (WebSocket)
    express.static()  ──────► Browser (HTTP/HTML)
```

## Quick start

```bash
npm install
cp .env.example .env   # then edit .env if needed
npm start
```

Open http://localhost:3000

### Optional: serve over HTTPS (local)

1. Generate a self-signed certificate (once):

   ```bash
   openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"
   ```

2. Start the server with HTTPS enabled:

   ```bash
   PORT=3000 \
   HTTPS_PORT=3443 \
   SSL_KEY_PATH=./key.pem \
   SSL_CERT_PATH=./cert.pem \
   npm start
   ```

3. Open `https://localhost:3443` (your browser will warn about the self-signed cert). All WebSocket traffic will automatically use `wss://`.

## Configuration (environment variables)

| Variable        | Default                 | Description                                                                 |
|-----------------|-------------------------|-----------------------------------------------------------------------------|
| `MQTT_URL`      | `mqtt://localhost:1883` | MQTT broker URL                                                             |
| `MQTT_USER`     | *(empty)*               | MQTT username (if required)                                                 |
| `MQTT_PASS`     | *(empty)*               | MQTT password (if required)                                                 |
| `MQTT_TOPIC`    | `flexit/nordic`         | Topic your device publishes to                                              |
| `PORT`          | `3000`                  | HTTP port for the dashboard (used for plain HTTP, or HTTP→HTTPS redirect)  |
| `HTTPS_PORT`    | `3443`                  | HTTPS port when TLS is configured                                          |
| `SSL_KEY_PATH`  | *(empty)*               | Path to TLS private key (PEM). If set together with `SSL_CERT_PATH`, HTTPS is enabled. |
| `SSL_CERT_PATH` | *(empty)*               | Path to TLS certificate (PEM).                                             |

### Example with custom broker (.env)

Create a `.env` file:

```bash
MQTT_URL=mqtt://10.0.0.22:1883
MQTT_TOPIC=flexit/nordic/800150-001333
PORT=8080
```

Then run:

```bash
npm start
```

### With a password-protected broker

```bash
MQTT_URL=mqtt://homeassistant.local:1883 \
MQTT_USER=myuser \
MQTT_PASS=mypassword \
npm start
```

## Docker

### Plain HTTP

Build and run with Docker:

```bash
docker build -t flexit-dashboard .
docker run -p 3000:3000 \
  -e MQTT_URL=mqtt://10.0.0.22:1883 \
  -e MQTT_TOPIC=flexit/800150-001333/state \
  flexit-dashboard
```

Open `http://localhost:3000`.

### HTTPS (self‑signed, local)

Assuming you have `key.pem` and `cert.pem` on the host:

```bash
docker run -d -p 3000:3000 -p 3443:3443 \
  -e MQTT_URL=mqtt://10.0.0.22:1883 \
  -e MQTT_TOPIC=flexit/800150-001333/state \
  -e PORT=3000 \
  -e HTTPS_PORT=3443 \
  -e SSL_KEY_PATH=/certs/key.pem \
  -e SSL_CERT_PATH=/certs/cert.pem \
  -v $(pwd)/key.pem:/certs/key.pem:ro \
  -v $(pwd)/cert.pem:/certs/cert.pem:ro \
  flexit-dashboard
```

Then open `https://localhost:3443` in your browser. Port `3000` will redirect to HTTPS.

### Docker Compose

Use Docker Compose (reads `.env` or environment):

```bash
# Optional: create .env with MQTT_URL, MQTT_USER, MQTT_PASS, MQTT_TOPIC, PORT, HTTPS_PORT, SSL_KEY_PATH, SSL_CERT_PATH
docker compose up -d
```

Open `http://localhost:3000` or `https://localhost:3443` (depending on how you mapped the ports). The container connects to your MQTT broker using the given env vars; ensure the broker is reachable from the container (for example, use your host IP instead of `localhost` if the broker runs on the host).

## Development (auto-restart on file changes)

```bash
npm run dev
```
Requires Node.js 18+.

## Expected MQTT payload format

```json
{
  "device":  { "serial_number": "800150-001333", "name": "Flexit Nordic", "model": "" },
  "climate": { "hvac_mode": "fan_only", "preset_mode": "home", ... },
  "sensors": { "outside_air_temperature": 2.2, "supply_air_fan_rpm": 3376, ... },
  "numbers": { "home_supply_fan_setpoint": 70, ... },
  "switches":{ "electric_heater": true, ... }
}
```
