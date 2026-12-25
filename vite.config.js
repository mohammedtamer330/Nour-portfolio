import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Runs the two /api functions during `npm run dev` and `npm run preview`,
// the same way Vercel runs them when the site is online.
const api = () => {
  const use = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const name = req.url.match(/^\/api\/(works|thumb)(\?|$)/)?.[1];
      if (!name) return next();
      try {
        const { default: handler } = await import(pathToFileURL(resolve(`api/${name}.js`)).href);
        await handler(req, res);
      } catch (error) {
        next(error);
      }
    });
  };
  return { name: 'local-api', configureServer: use, configurePreviewServer: use };
};

export default { plugins: [api()], build: { target: 'es2020' } };
