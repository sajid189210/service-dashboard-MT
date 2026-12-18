import { app } from './src/app.js';

const server = app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1', () => {
  console.log('Listening at http://127.0.0.1:' + server.address().port);
});
