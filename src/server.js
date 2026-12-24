const app = require("./app");
const { port } = require("./config");

app.listen(port, error => {
  if (error) {
    console.error('Ошибка запуска:', error.message);
    process.exitCode = 1;
    return;
  }
  console.log('Сервер запущен на http://localhost:' + port);
});
