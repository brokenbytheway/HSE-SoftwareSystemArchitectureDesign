import { createApp } from "./app";

async function main() {
  const { app } = await createApp();
  app.enableShutdownHooks();
  await app.listen(3000, "127.0.0.1");
  console.log("API продажи билетов запущен на http://127.0.0.1:3000");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
