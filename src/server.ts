import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { OpenClawClient } from './openclaw-client.js';

const { OPENCLAW_URL, OPENCLAW_TOKEN, PORT = '3000' } = process.env;

if (!OPENCLAW_URL || !OPENCLAW_TOKEN) {
  console.error('Missing OPENCLAW_URL or OPENCLAW_TOKEN in environment');
  process.exit(1);
}

const client = new OpenClawClient({ url: OPENCLAW_URL, token: OPENCLAW_TOKEN });

client.on('stateChange', (state: string) => console.log(`[openclaw] state: ${state}`));
client.on('error', (err: Error) => console.error(`[openclaw] error:`, err.message));
client.on('connected', () => console.log('[openclaw] connected and authenticated'));
client.on('event', (evt: { event: string; payload?: Record<string, unknown> }) => {
  if (evt.event === 'connect.challenge') return;
  if (evt.event === 'chat') {
    console.log(`[openclaw] chat:`, JSON.stringify(evt.payload, null, 2));
  } else {
    console.log(`[openclaw] event: ${evt.event}`);
  }
});

client.connect();

const app = express();
app.use(cors());
app.use(express.json());

// Middleware: ensure client is connected before handling requests
app.use('/api', (_req, res, next) => {
  if (client.state !== 'connected') {
    res.status(503).json({ error: 'OpenClaw client not connected', state: client.state });
    return;
  }
  next();
});

app.get('/api/health', async (_req, res) => {
  try {
    const result = await client.health();
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.get('/api/status', async (_req, res) => {
  try {
    const result = await client.status();
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.get('/api/config', async (_req, res) => {
  try {
    const result = await client.configGet();
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.post('/api/wake', async (req, res) => {
  try {
    const { text, mode = 'now' } = req.body;
    if (!text) {
      res.status(400).json({ error: 'text is required' });
      return;
    }
    const result = await client.wake({ text, mode });
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.post('/api/agent', async (req, res) => {
  try {
    const { message, name, agentId, wakeMode, deliver, channel } = req.body;
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    const result = await client.agent({ message, name, agentId, wakeMode, deliver, channel });
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionKey = 'agent:main:main' } = req.body;
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    const result = await client.chatSend({ message, sessionKey });
    res.json(result);
  } catch (err: unknown) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.listen(Number(PORT), () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
  console.log(`[server] connecting to ${OPENCLAW_URL}`);
});
