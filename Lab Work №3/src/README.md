# Лабораторная № 3 · Покупка билета в музей

Пункт 4, вариант 40, ВИ-01. Посетитель бронирует места на сеанс, получает ссылку на оплату и запрашивает оформленные билеты. Подтверждение оплаты выпускает по билету на каждое место. При отказе банка бронь снимается.

## Запуск демонстрации

Нужны Node.js 26 и npm. Распакуйте архив, откройте терминал в папке с `package.json` и выполните команды. Для первой установки нужен доступ к реестру npm.

```sh
npm ci
npm run build
npm run demo
```

Демонстрация поднимает локальный NestJS API на свободном порту, оформляет заказ через HTTP, отправляет подписанное уведомление от имени платёжного сервиса и завершает процесс. Первоначальная стоимость двух билетов по 500 ₽ составляет 1 000 ₽. С кодом `STUDENT` скидка составляет 200 ₽. В консоли появятся сумма `800.00`, переход из `PENDING` в `PAID`, два билета с разными кодами и одна задача для турникетов.

Для локального запуска используется встроенный PostgreSQL (PGlite) с восемью таблицами из ERD. Учебный платёжный адаптер выдаёт ссылку с идентификатором сессии на зарезервированном домене `.invalid`. Результат оплаты имитирует подписанный webhook. Очередь хранит задания в памяти процесса. Каждый запуск начинает работу с чистой базой и двумя свободными местами.

## Тестирование

Если VS Code подсвечивает импорты `node:assert/strict`, `node:test` или `node:crypto`, откройте папку `Lab3` целиком и выполните `npm ci` из папки с `package.json` и `tsconfig.json`. Типы Node.js входят в зависимости разработки. Если диагностика сохранилась после установки, выберите **TypeScript: Select TypeScript Version → Use Workspace Version** и выполните **TypeScript: Restart TS Server** из палитры команд.

```sh
npm test
```

Команда компилирует TypeScript и запускает семь тестов средствами Node.js. Ожидаемый итог — `pass 7`, `fail 0`. Два теста выполняют один и тот же сценарий покупки с разными платёжными адаптерами. Остальные проверяют конкуренцию за последние места, отмену и повторное бронирование, подпись и данные уведомления, входные параметры заказа, сбой создания платежа и округление скидки. [Сквозные тесты](./tests/sales.test.ts)

## Ручной запуск API

После сборки выполните `npm start` и оставьте терминал открытым. API слушает `http://127.0.0.1:3000`. В другом окне PowerShell можно пройти всю покупку следующими командами.

```powershell
$api = 'http://127.0.0.1:3000'
$order = @{
    visitDate = '2030-05-18'
    timeSlotId = '30000000-0000-4000-8000-000000000001'
    ticketTypeId = '10000000-0000-4000-8000-000000000001'
    quantity = 2
    benefitCode = 'STUDENT'
} | ConvertTo-Json -Compress
$created = Invoke-RestMethod "$api/orders" -Method Post -ContentType 'application/json' -Body $order
Invoke-RestMethod "$api/orders/$($created.orderId)"

$event = @{
    orderId = $created.orderId
    paymentId = ([uri]$created.paymentUrl).Segments[-1]
    status = 'SUCCEEDED'
} | ConvertTo-Json -Compress
$utf8 = [Text.Encoding]::UTF8
$hmac = [Security.Cryptography.HMACSHA256]::new($utf8.GetBytes('local-museum-demo'))
$signature = [BitConverter]::ToString($hmac.ComputeHash($utf8.GetBytes($event))).Replace('-', '')
$hmac.Dispose()
Invoke-RestMethod "$api/payments/webhook" -Method Post -ContentType 'application/json' -Headers @{'X-Signature' = $signature} -Body $event
Invoke-RestMethod "$api/orders/$($created.orderId)" | ConvertTo-Json -Depth 4
```

Для проверки отказа перезапустите API и укажите `DECLINED` перед вычислением подписи. Заказ получит статус `CANCELED`, список билетов будет пуст, а места снова станут доступны. Сервер останавливается сочетанием Ctrl+C.
