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

## Configuration (environment variables)

| Variable     | Default                  | Description                        |
|--------------|--------------------------|------------------------------------|
| `MQTT_URL`   | `mqtt://localhost:1883`  | MQTT broker URL                    |
| `MQTT_USER`  | *(empty)*                | MQTT username (if required)        |
| `MQTT_PASS`  | *(empty)*                | MQTT password (if required)        |
| `MQTT_TOPIC` | `flexit/nordic`          | Topic your device publishes to     |
| `PORT`       | `3000`                   | HTTP port for the dashboard        |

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

Build and run with Docker:

```bash
docker build -t flexit-dashboard .
docker run -p 3000:3000 \
  -e MQTT_URL=mqtt://10.0.0.22:1883 \
  -e MQTT_TOPIC=flexit/800150-001333/state \
  flexit-dashboard
```

Or use Docker Compose (reads `.env` or environment):

```bash
# Optional: create .env with MQTT_URL, MQTT_USER, MQTT_PASS, MQTT_TOPIC, PORT
docker compose up -d
```

Open http://localhost:3000 (or the port you set). The container connects to your MQTT broker using the given env vars; ensure the broker is reachable from the container (e.g. use your host IP instead of `localhost` if the broker runs on the host).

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
