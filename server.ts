
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());
  app.use(cors({
    origin: true,
    credentials: true
  }));

  // LinkedIn OAuth Endpoints
  app.get('/api/auth/linkedin/url', (req, res) => {
    const client_id = process.env.LINKEDIN_CLIENT_ID;
    const redirect_uri = process.env.LINKEDIN_REDIRECT_URI || `${process.env.APP_URL}/auth/linkedin/callback`;
    
    if (!client_id) {
      return res.status(500).json({ error: 'LINKEDIN_CLIENT_ID not configured' });
    }

    const scope = 'openid profile email';
    const state = Math.random().toString(36).substring(7);
    
    const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${client_id}&redirect_uri=${encodeURIComponent(redirect_uri)}&state=${state}&scope=${encodeURIComponent(scope)}`;
    
    res.json({ url });
  });

  app.get(['/auth/linkedin/callback', '/auth/linkedin/callback/'], async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
      return res.send(`<html><body><script>window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: '${error}' }, '*'); window.close();</script></body></html>`);
    }

    try {
      const client_id = process.env.LINKEDIN_CLIENT_ID;
      const client_secret = process.env.LINKEDIN_CLIENT_SECRET;
      const redirect_uri = process.env.LINKEDIN_REDIRECT_URI || `${process.env.APP_URL}/auth/linkedin/callback`;

      // Exchange code for token
      const tokenResponse = await axios.post('https://www.linkedin.com/oauth/v2/accessToken', null, {
        params: {
          grant_type: 'authorization_code',
          code,
          client_id,
          client_secret,
          redirect_uri,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      const accessToken = tokenResponse.data.access_token;

      // Get user profile using OpenID Connect
      const userRes = await axios.get('https://api.linkedin.com/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      const userData = userRes.data;
      // userData usually contains: sub (id), name, given_name, family_name, picture, email, etc.

      // Set cookie (SameSite=none; Secure for iframe)
      res.cookie('linkedin_user', JSON.stringify({
        id: userData.sub,
        name: userData.name,
        picture: userData.picture,
        email: userData.email,
        headline: userData.headline || 'Professional' // LinkedIn sometimes doesn't return headline in userinfo
      }), {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
      });

      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful! Closing window...</p>
          </body>
        </html>
      `);
    } catch (err: any) {
      console.error('LinkedIn OAuth Error:', err.response?.data || err.message);
      res.status(500).send('Authentication failed');
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const user = req.cookies.linkedin_user;
    if (user) {
      res.json(JSON.parse(user));
    } else {
      res.status(401).json({ error: 'Not authenticated' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('linkedin_user', {
      httpOnly: true,
      secure: true,
      sameSite: 'none'
    });
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
