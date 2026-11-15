const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`Máy chủ đang chạy tại http://localhost:${env.port}`);
});
