import { app } from './src/app.js';

const server = app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1', error => {
  if (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  console.log('Listening at http://127.0.0.1:' + server.address().port);
});

