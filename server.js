require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;
const HIBP_RANGE_URL = 'https://api.pwnedpasswords.com/range/';

function createApp({ fetchImpl = global.fetch } = {}) {
  const api = express();

  api.disable('x-powered-by');
  api.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://unpkg.com'],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
  }));
  api.use(express.json({ limit: '4kb' }));
  api.use('/api/', rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }));

  api.post('/api/pwned-range', async (req, res) => {
    const prefix = req.body?.hashPrefix;

    if (typeof prefix !== 'string' || !/^[A-Fa-f0-9]{5}$/.test(prefix)) {
      return res.status(400).json({ error: 'A five-character hexadecimal hash prefix is required.' });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      let response;

      try {
        response = await fetchImpl(`${HIBP_RANGE_URL}${prefix.toUpperCase()}`, {
          headers: {
            'Add-Padding': 'true',
            'User-Agent': 'Password-Strength-Checker',
          },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        throw new Error(`Pwned Passwords returned ${response.status}`);
      }

      const text = await response.text();
      if (!text || text.length > 1024 * 1024) {
        throw new Error('Invalid Pwned Passwords response');
      }

      return res.type('text/plain').send(text);
    } catch (error) {
      console.error('Leak range lookup failed:', error.name === 'AbortError' ? 'timeout' : error.message);
      return res.status(502).json({ error: 'Could not check for leaks' });
    }
  });

  api.use(express.static(path.join(__dirname, 'public')));

  api.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof SyntaxError) {
      return res.status(400).json({ error: 'Invalid JSON request.' });
    }
    return res.status(500).json({ error: 'Unexpected server error.' });
  });

  return api;
}

if (require.main === module) {
  app.use(createApp());
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
