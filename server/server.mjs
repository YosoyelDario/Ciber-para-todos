import { projectRoot } from './config/environment.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { google } from 'googleapis';
import { createDrive } from './integrations/google/drive-client.mjs';
import { openStore } from './database/access-store.mjs';
import { createApp } from './http/app.mjs';
import { validateConfig } from './config/validate-drive-config.mjs';
import { createSchoolRegistry } from './modules/schools/school-registry.mjs';
import { publicBasePath } from './config/public-path.mjs';

const config = validateConfig(
  JSON.parse(
    readFileSync(
      resolve(projectRoot, process.env.DRIVE_CONFIG_PATH || 'server/config/drive.example.json'),
      'utf8',
    ),
  ),
);
const store = openStore(
  resolve(projectRoot, process.env.DATABASE_PATH || 'server/data/access.sqlite'),
);
const identity = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID);
const drive = createDrive(config, process.env);
const seed = JSON.parse(
  readFileSync(resolve(projectRoot, 'server/catalogs/schools.initial.json'), 'utf8'),
);
const schools = createSchoolRegistry({ config, store, drive, seed });
const basePath = publicBasePath(process.env.APP_BASE_PATH);
const synchronizeSchools = (options) =>
  schools.sync(options).catch(() => {
    console.error(
      'No se pudieron sincronizar los colegios con Drive. Se conserva el catálogo local.',
    );
  });
// Legacy schools receive a ficha on their first connection. Further scans only read Drive.
void synchronizeSchools({ initialize: true });
const schoolTimer = setInterval(() => void synchronizeSchools(), 60000);
schoolTimer.unref();
const app = createApp({
  config,
  store,
  drive,
  schools,
  verifyIdentity: async (credential) =>
    (
      await identity.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })
    ).getPayload(),
});
if (process.env.NODE_ENV === 'production') app.use(express.static(resolve(projectRoot, 'dist')));
const listener = express();
listener.disable('x-powered-by');
if (basePath) {
  listener.use((req, res, next) => {
    if (req.path !== basePath) return next();
    const query = req.originalUrl.slice(req.path.length);
    res.redirect(308, basePath + '/' + query);
  });
}
listener.use(basePath || '/', app);
const port = Number(process.env.PORT || 3001);
const server = listener.listen(port, '127.0.0.1', () =>
  console.log(`Backend CiberEduca: http://127.0.0.1:${port}${basePath}/`),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    clearInterval(schoolTimer);
    server.close(() => {
      store.close();
      process.exit(0);
    });
  });
