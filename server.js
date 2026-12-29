import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/data.js', (_req, res) => {
  res.type('application/javascript');
  res.sendFile(path.join(__dirname, 'data.js'));
});

app.use('/images', express.static(path.join(__dirname, 'images'), { dotfiles: 'ignore' }));

app.use((_req, res) => {
  res.status(404).send('Not found');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
