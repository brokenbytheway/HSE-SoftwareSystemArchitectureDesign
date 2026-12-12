# Лабораторная работа №3. Принципы проектирования на уровне методов и классов

## Титульный блок

| Поле | Значение |
|---|---|
| **Учащийся** | Коссе Леон Александрович |
| **Группа** | РИС-23-2 |
| **Вариант** | №40 - Система продажи билетов, записи на экскурсии и управления событиями музея |
| **Ссылка на работу №1** | [Отчёт по лабораторной работе №1](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/main/Lab%20Work%20%E2%84%961/docs/LAB_1_REPORT.md) |
| **Ссылка на работу №2** | [Отчёт по лабораторной работе №2](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/main/Lab%20Work%20%E2%84%962/docs/LAB_2_REPORT.md) |
| **Хранилище** | https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign |
| **Выбранный вариант использования** | ВИ-01 [ФТ-01] Купить билет онлайн |

**Тема:** Использование принципов проектирования на уровне методов и классов.

**Цель:** Получить опыт проектирования и реализации модулей с использованием принципов KISS, YAGNI, DRY, SOLID и других.

---

## Краткое описание выбранного варианта использования

Выбран вариант использования ВИ-01 [ФТ-01] "Купить билет онлайн" (UC-01 в ЛР №1): посетитель выбирает дату, время и тип билета, система рассчитывает стоимость с учётом скидок и льгот (ФТ-04), инициирует оплату во внешнем платёжном сервисе (ФТ-02), после успешной оплаты оформляет билет и ставит в очередь задачу передачи его данных на турникеты (ФТ-08). Сценарий выбран как наиболее насыщенный деловой логикой: он объединяет проверку доступности билетов на выбранное время, расчёт цены, обработку платежа с альтернативными ветвями ("билеты недоступны", "платёж отклонён") и взаимодействие с внешними системами. В сценарии участвуют компоненты контейнера "API-приложение": SalesController, SalesService, PricingService, PaymentClient, Repositories и JobPublisher.

---

## Оглавление

1. [Диаграмма контейнеров](#1-диаграмма-контейнеров)
2. [Диаграмма компонентов](#2-диаграмма-компонентов)
3. [Диаграмма последовательности](#3-диаграмма-последовательности)
4. [Модель базы данных](#4-модель-базы-данных)
5. [Применение основных принципов разработки](#5-применение-основных-принципов-разработки)
6. [Дополнительные принципы разработки](#6-дополнительные-принципы-разработки)

---

## 1. Диаграмма контейнеров

Ниже приведена диаграмма контейнеров из [работы №2](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/main/Lab%20Work%20%E2%84%962/docs/LAB_2_REPORT.md). Зелёной рамкой выделен контейнер, для которого далее показан программный код. Остальные контейнеры и внешние системы оставлены без изменений для сохранения контекста.

![Диаграмма контейнеров](./c4/02-containers-lab3.png)

**Детализируемый контейнер:** "API-приложение" (`Node.js 26 / NestJS`). В нём сосредоточена бизнес-логика ВИ-01: выбор билета, расчёт стоимости, инициирование оплаты, оформление билета и постановка задачи передачи данных на турникеты. Выполнение этой задачи происходит в контейнере "Фоновый воркер" и в код данной работы не входит.

---

## 2. Диаграмма компонентов

![Диаграмма компонентов](./c4/03-components-api-lab3.png)

| № | Компонент | Роль | Функциональное требование | Файл с кодом |
|---|---|---|---|---|
| [1] | `SalesController` | Controller / API Layer | ФТ-01, ФТ-02 | `src/server/controllers/sales.controller.ts` |
| [2] | `SalesService` | Application Service (use cases) | ФТ-01, ФТ-02 | `src/server/services/sales.service.ts` |
| [3] | `PricingService` | Domain Service | ФТ-04 | `src/server/domain/pricing.service.ts` |
| [4] | `PaymentClient` | Integration (внешний адаптер) | ФТ-02 | `src/server/integrations/payment.client.ts` |
| [5] | `Repositories` | Repository | — | `src/server/repositories/ticket.repository.ts` |
| [6] | `JobPublisher` | Events / Message Publisher | ФТ-08 | `src/server/queue/job-publisher.ts` |

---

## 3. Диаграмма последовательности

Диаграмма показывает вариант использования ВИ-01 «Купить билет онлайн» от запроса посетителя до получения им результата. Участниками выступают посетитель, а также реальные компоненты и контейнеры модели C4 из разделов 1 и 2: `Веб-приложение`, `SalesController`, `SalesService`, `PricingService`, `Repositories`, `PaymentClient`, `JobPublisher`, а также база данных PostgreSQL, Redis и внешний платёжный сервис. Для каждого вызова указан метод с параметрами.

```mermaid
sequenceDiagram
    autonumber
    actor Visitor as Посетитель музея
    participant W as Веб-приложение<br/>[SPA, React]
    participant C as SalesController<br/>[Controller]
    participant S as SalesService<br/>[Application Service]
    participant P as PricingService<br/>[Domain Service]
    participant R as Repositories<br/>[Repository, TypeORM]
    participant DB as База данных<br/>[PostgreSQL]
    participant PC as PaymentClient<br/>[Integration]
    participant PS as Платёжный сервис<br/>[внешняя система]
    participant J as JobPublisher<br/>[BullMQ]
    participant Q as Кэш и очередь задач<br/>[Redis]

    Note over Visitor,Q: Этап 1. Создание заказа и инициирование оплаты

    Visitor->>W: Оформляет заказ на билет<br/>submitTicketOrder(visitDate, timeSlotId, ticketTypeId, quantity, benefitCode)
    W->>C: Отправляет запрос на создание заказа<br/>POST /orders (visitDate, timeSlotId, ticketTypeId, quantity, benefitCode)
    C->>S: Передаёт данные заказа в сервис<br/>createOrder(dto: CreateOrderDto)

    S->>P: Просит рассчитать стоимость с учётом скидки<br/>calculatePrice(ticketTypeId, quantity, benefitCode, visitDate)
    P->>R: Запрашивает тариф и правило скидки<br/>getTariffAndDiscountRule(ticketTypeId, benefitCode, visitDate)
    R->>DB: Читает тариф и подходящую льготу<br/>SELECT t.price, d.id, d.discount_percent FROM tariffs t LEFT JOIN discount_rules d<br/>ON d.benefit_code = benefitCode (с проверкой discount_rule_ticket_types)<br/>WHERE t.ticket_type_id = ticketTypeId AND visitDate входит в срок действия
    DB-->>R: Возвращает тариф и правило скидки<br/>tariff, discountRule
    R-->>P: Возвращает тариф и правило скидки<br/>tariff, discountRule
    P-->>S: Возвращает расчёт: цена, скидка, итог<br/>PriceQuote(baseAmount, discountAmount, total, discountRuleId)

    S->>R: Просит атомарно забронировать места и создать заказ<br/>reserveSlotAndCreateOrder(dto, quote)
    R->>DB: Бронирует места одним условным запросом, затем создаёт заказ<br/>UPDATE time_slots SET sold = sold + quantity<br/>WHERE id = timeSlotId AND capacity - sold >= quantity,<br/>затем INSERT INTO orders (status = PENDING, expires_at), если строка обновлена

    alt UPDATE не затронул строк (место занято)
        DB-->>R: Сообщает, что места не забронированы<br/>rowsAffected = 0
        R-->>S: Сообщает, что свободных мест нет<br/>SlotUnavailableError(timeSlotId)
        S-->>C: Передаёт ошибку «место занято»<br/>SlotUnavailableError(timeSlotId)
        C-->>W: Отвечает ошибкой «место занято»<br/>409 Conflict (code: SLOT_UNAVAILABLE)
        W-->>Visitor: Показывает сообщение о нехватке мест<br/>showUnavailableMessage()
        Note over Visitor: Посетитель выбирает другое время

    else места забронированы
        DB-->>R: Возвращает идентификатор заказа<br/>orderId
        R-->>S: Возвращает созданный заказ (ожидает оплаты)<br/>Order(orderId, status = PENDING)

        S->>PC: Просит создать платёж<br/>createPayment(orderId, quote.total)
        PC->>PS: Отправляет запрос на оплату<br/>POST /payments (orderId, amount, returnUrl)
        PS-->>PC: Возвращает идентификатор платежа и ссылку на оплату<br/>paymentId, paymentUrl
        PC-->>S: Возвращает платёжную сессию<br/>PaymentSession(paymentId, paymentUrl)

        S->>R: Сохраняет платёж<br/>savePayment(orderId, paymentId)
        R->>DB: Создаёт запись о платеже<br/>INSERT INTO payments (order_id, external_payment_id, amount, status = CREATED)
        DB-->>R: Подтверждает создание записи<br/>ok
        R-->>S: Подтверждает сохранение платежа<br/>ok

        S-->>C: Возвращает заказ и ссылку на оплату<br/>OrderCreated(orderId, paymentUrl)
        C-->>W: Подтверждает создание заказа<br/>201 Created (orderId, paymentUrl)
        W-->>Visitor: Перенаправляет на страницу оплаты<br/>redirectToCheckout(paymentUrl)

        Note over Visitor,PS: Посетитель переходит на paymentUrl и оплачивает билет

        Visitor->>PS: Вводит платёжные данные и оплачивает<br/>completePayment(paymentId, paymentDetails)
        PS-->>Visitor: Показывает результат оплаты<br/>showPaymentResult(status)

        Note over Visitor,Q: Этап 2. Результат оплаты от платёжного сервиса (webhook)

        PS->>C: Уведомляет систему о результате платежа<br/>POST /payments/webhook (orderId, paymentId, status)<br/>Заголовок: X-Signature
        C->>C: Проверяет подпись уведомления<br/>verifySignature(headers, body)
        C->>S: Передаёт результат оплаты в сервис<br/>handlePaymentResult(orderId, paymentId, status)

        alt status = SUCCEEDED (платёж успешен)
            S->>R: Отмечает платёж и заказ оплаченными, выпускает билеты<br/>applyPayment(orderId, paymentId, SUCCEEDED)
            R->>DB: Обновляет платёж и заказ (только из статуса PENDING), создаёт билеты<br/>UPDATE payments SET status = SUCCEEDED, paid_at и UPDATE orders SET status = PAID<br/>WHERE status = PENDING и INSERT INTO tickets
            DB-->>R: Возвращает идентификаторы билетов<br/>ticketIds
            R-->>S: Возвращает выпущенные билеты<br/>tickets (ticketId, code)

            S->>J: Просит поставить задачу передачи билетов на турникеты<br/>enqueueTurnstileSync(orderId, ticketIds)
            J->>Q: Добавляет задачу в очередь<br/>add(turnstile-sync, ticketIds)
            Q-->>J: Возвращает идентификатор задачи<br/>jobId
            J-->>S: Возвращает идентификатор задачи<br/>jobId

        else status = DECLINED (платёж отклонён)
            S->>R: Просит отметить платёж отклонённым и отменить заказ<br/>applyPayment(orderId, paymentId, DECLINED)
            R->>DB: Обновляет платёж и заказ, освобождает места<br/>UPDATE payments SET status = DECLINED и UPDATE orders SET status = CANCELED и<br/>UPDATE time_slots SET sold = sold - quantity
            DB-->>R: Подтверждает изменение<br/>ok
            R-->>S: Подтверждает отмену заказа<br/>ok
        end

        S-->>C: Возвращает итоговый статус заказа<br/>PaymentHandled(orderId, orderStatus)
        C-->>PS: Подтверждает приём уведомления<br/>200 OK

        Note over Visitor,Q: Этап 3. Получение результата посетителем

        Visitor->>W: Проверяет статус заказа<br/>getOrderStatus(orderId)
        W->>C: Запрашивает заказ с билетами<br/>GET /orders/:orderId
        C->>S: Просит получить заказ<br/>getOrder(orderId)
        S->>R: Запрашивает заказ вместе с билетами<br/>findOrderWithTickets(orderId)
        R->>DB: Читает заказ и связанные билеты<br/>SELECT o.status, t.id, t.code FROM orders o LEFT JOIN tickets t<br/>ON t.order_id = o.id WHERE o.id = orderId
        DB-->>R: Возвращает заказ и билеты<br/>order, tickets
        R-->>S: Возвращает заказ с билетами<br/>order
        S-->>C: Возвращает представление заказа<br/>OrderView(orderId, status, tickets)
        C-->>W: Отвечает статусом заказа и билетами<br/>200 OK (status, tickets)

        alt status = PAID (покупка успешна)
            W-->>Visitor: Показывает купленные билеты<br/>displayTicket(tickets)
        else status = PENDING (результат оплаты ещё не получен)
            W-->>Visitor: Сообщает, что оплата ещё подтверждается<br/>showPaymentPending()
        else status = CANCELED (оплата не прошла)
            W-->>Visitor: Показывает сообщение об ошибке оплаты<br/>showPaymentError()
        end
    end
```
**Пояснения к сценарию:**

На первом этапе `SalesController` передаёт заказ в `SalesService`, а `PricingService` через `Repositories` получает тариф и правило скидки и возвращает `PriceQuote`. Затем `SalesService` одним условным запросом бронирует места и создаёт заказ в статусе `PENDING`. Бронирование мест и создание заказа выполняются в рамках одной транзакции, что обеспечивает атомарность операции: если создание заказа завершается ошибкой, резервирование мест также отменяется. Здесь находится первая точка ветвления `alt` - "место занято": если обновление не затронуло ни одной строки, возвращается `SlotUnavailableError`, клиент получает `409 Conflict`, а посетитель выбирает другое время (проверка и бронь в одном запросе исключают продажу одного места двум посетителям). Если места забронированы, локальный адаптер `PaymentClient` имитирует создание платёжной сессии во внешнем сервисе, `Repositories` сохраняет его в статусе `CREATED`, и клиенту возвращается ссылка на оплату. На втором этапе платёжный сервис присылает результат на webhook `SalesController`, который проверяет подпись; вторая точка ветвления `alt`: при успешной оплате платёж переводится в статус `SUCCEEDED`, а заказ - в статус `PAID` (повторное уведомление ничего не меняет, так как обновление выполняется только из `PENDING`), выпускаются билеты, а `JobPublisher` ставит в очередь Redis задачу передачи их на турникеты; при `DECLINED` платёж помечается отклонённым, заказ отменяется, места освобождаются, а для повторной попытки посетитель оформляет новый заказ. На третьем этапе веб-приложение по запросу посетителя получает статус заказа и показывает либо билеты (`PAID`), либо сообщение об ожидании подтверждения (`PENDING`) или об ошибке оплаты (`CANCELED`).

---

## 4. Модель базы данных

```mermaid
erDiagram
    discount_rules ||--o{ discount_rule_ticket_types : "действует для"
    ticket_types ||--o{ discount_rule_ticket_types : "входит в"
    ticket_types ||--o{ tariffs : "имеет тарифы"
    ticket_types ||--o{ orders : "заказывается"
    discount_rules |o--o{ orders : "применяется к"
    time_slots ||--o{ orders : "бронируется на"
    orders ||--o| payments : "оплачивается"
    orders ||--o{ tickets : "содержит"

    ticket_types {
        uuid id PK "NOT NULL"
        varchar(100) name UK "NOT NULL"
        varchar(500) description "NULL"
        boolean is_active "NOT NULL"
    }

    tariffs {
        uuid id PK "NOT NULL"
        uuid ticket_type_id FK "NOT NULL"
        numeric(10,2) price "NOT NULL, больше 0"
        date valid_from "NOT NULL"
        date valid_to "NULL, пока тариф действует"
    }

    discount_rules {
        uuid id PK "NOT NULL"
        varchar(50) benefit_code UK "NOT NULL"
        varchar(100) title "NOT NULL"
        numeric(5,2) discount_percent "NOT NULL, от 0 до 100"
        date valid_from "NOT NULL"
        date valid_to "NULL, пока правило действует"
    }

    discount_rule_ticket_types {
        uuid discount_rule_id PK, FK "NOT NULL"
        uuid ticket_type_id PK, FK "NOT NULL"
    }

    time_slots {
        uuid id PK "NOT NULL"
        date visit_date "NOT NULL, уникально вместе с start_time"
        time start_time "NOT NULL"
        time end_time "NOT NULL"
        int capacity "NOT NULL, больше 0"
        int sold "NOT NULL, от 0 до capacity (CHECK)"
    }

    orders {
        uuid id PK "NOT NULL"
        uuid time_slot_id FK "NOT NULL"
        uuid ticket_type_id FK "NOT NULL"
        uuid discount_rule_id FK "NULL, если льгота не применена"
        int quantity "NOT NULL, больше 0"
        numeric(10,2) base_amount "NOT NULL"
        numeric(10,2) discount_amount "NOT NULL"
        numeric(10,2) total_amount "NOT NULL"
        varchar(20) status "NOT NULL, PENDING PAID CANCELED"
        timestamp created_at "NOT NULL"
        timestamp expires_at "NOT NULL, срок удержания мест до оплаты"
    }

    payments {
        uuid id PK "NOT NULL"
        uuid order_id FK, UK "NOT NULL"
        varchar(100) external_payment_id UK "NOT NULL"
        numeric(10,2) amount "NOT NULL"
        varchar(20) status "NOT NULL, CREATED SUCCEEDED DECLINED"
        timestamp created_at "NOT NULL"
        timestamp paid_at "NULL, до получения webhook"
    }

    tickets {
        uuid id PK "NOT NULL"
        uuid order_id FK "NOT NULL"
        varchar(64) code UK "NOT NULL"
        timestamp issued_at "NOT NULL"
        timestamp turnstile_synced_at "NULL, до передачи на турникеты"
    }
```

**Пояснения:**

Модель содержит восемь сущностей. Центральная сущность `orders` связана с сеансом `time_slots` и типом билета `ticket_types` (каждый заказ относится ровно к одному сеансу и одному типу билета, а у сеанса и типа может быть много заказов (`0..*`); льгота `discount_rules` необязательна (`0..1`). Платёж `payments` создаётся для заказа не более одного раза (`0..1`, уникальный `order_id`), билеты `tickets` появляются только после оплаты (`0..*`). Связь "многие ко многим" между скидками и типами билетов (на какие билеты действует льгота) разрешена таблицей `discount_rule_ticket_types` с составным первичным ключом, а для каждого типа билета может быть создано несколько тарифов с различными периодами действия. Поле `sold` в `time_slots` хранится отдельно для быстрой атомарной проверки доступности мест и учитывает как уже оплаченные билеты, так и места, временно зарезервированные неоплаченными заказами со статусом `PENDING`. Поле `expires_at` задаёт срок удержания мест до оплаты (освобождение просроченных заказов выполняется отдельной задачей и в данный срез не входит), а даты действия тарифов и скидок определяют периоды их применимости (для одного кода льготы предусмотрено одно правило скидки).

---

## 5. Применение основных принципов разработки

Для ВИ-01 «Купить билет онлайн» можно создать заказ, принять результат оплаты и получить заказ с билетами. Запрос проходит через контроллер NestJS, прикладной сервис, расчёт стоимости и SQL-репозиторий. В учебном запуске запросы выполняет встроенный PostgreSQL (PGlite), платёжную сессию создаёт локальный адаптер, а очередь задач для турникетов хранится в памяти.

| Принцип | Где применён | Фрагмент кода | Что даёт |
|---|---|---|---|
| 5.1 KISS — «делай проще» | [SalesService.createOrder](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/services/sales.service.ts) | `if (!orderId) throw new ConflictException({ code: "SLOT_UNAVAILABLE", message: "Нет мест на выбранный сеанс" });` | Простая проверка результата резервирования позволяет сразу завершить сценарий с ошибкой HTTP 409, если места недоступны. Это упрощает логику оформления заказа и позволяет избежать лишних вложенных условий. Платёжная сессия создаётся только после успешного резервирования. |
| 5.2 YAGNI — «не понадобится — не делай» | [JobPublisher.enqueueTurnstileSync](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/queue/job-publisher.ts) | `this.pending.set(orderId, { ticketIds });` | Для реализации выбранного варианта использования достаточно сохранить задачу с идентификаторами билетов в памяти. Полноценная очередь Redis/BullMQ и взаимодействие с турникетами оставлены для следующих этапов разработки. Это позволяет избежать реализации функциональности, не требуемой в рамках текущей работы. |
| 5.3 DRY — «не повторяйся» | [TicketRepository.cancelPendingOrder](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/repositories/ticket.repository.ts) | `await this.cancelPendingOrder(orderId, tx);` | Логика отмены заказа и освобождения мест вынесена в единый метод `cancelPendingOrder()`, используемый при отклонении платежа и при сбое создания платёжной сессии. Это устраняет дублирование кода и позволяет изменять правила отмены заказа в одном месте. Условие `status = 'PENDING'` защищает от повторного освобождения мест. |
| 5.4 SRP — единственная ответственность | [PricingService.calculatePrice](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/domain/pricing.service.ts) | `const discount = Math.round(base * tariff.discountBasisPoints / 10_000);` | Компонент `PricingService` отвечает только за расчёт стоимости билетов и скидок, не занимаясь резервированием мест, созданием заказов и обработкой платежей. Это позволяет изменять правила расчёта стоимости и тестировать их независимо от остальных компонентов системы. |
| 5.5 OCP — открытость/закрытость | [Выбор льготы в TicketRepository](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/repositories/ticket.repository.ts) | `ON link.ticket_type_id = tt.id AND d.benefit_code = $2` | Новые правила процентных скидок можно добавлять через базу данных, указывая код, размер, период действия и применимые типы билетов. Это позволяет расширять набор доступных льгот без изменения существующего алгоритма расчёта стоимости и сценария покупки. |
| 5.6 LSP — подстановка Барбары Лисков | [Контрактный тест покупки](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/tests/sales.test.ts) | `for (const gateway of [new PaymentClient(), new RecordingGateway()]) {` | Реализации `PaymentClient` и `RecordingGateway` являются взаимозаменяемыми в рамках контракта `PaymentGateway` и не требуют изменения логики сервиса продаж. Их взаимозаменяемость в сценарии покупки подтверждается одним и тем же HTTP-тестом, проверяющим выпуск билетов и отсутствие дублирования задач при повторном webhook. |
| 5.7 ISP — разделение интерфейсов | [Интерфейс TariffReader](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/domain/pricing.service.ts) | `constructor(private readonly tariffs: TariffReader) {}` | `PricingService` зависит от небольшого интерфейса `TariffReader`, содержащего только необходимый метод получения тарифа и правила скидки, а не от всего репозитория. Это уменьшает связанность компонентов и позволяет тестировать расчёт стоимости без подключения базы данных. |
| 5.8 DIP — инверсия зависимостей | [Конструктор SalesService](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/server/services/sales.service.ts) | `private readonly payments: PaymentGateway,` | Высокоуровневый компонент `SalesService` зависит от абстракции `PaymentGateway`, а не от конкретной реализации `PaymentClient`. Передача платёжного адаптера извне позволяет заменять его реализацию без изменения бизнес-логики покупки и упрощает тестирование. |

**Самопроверка:** Сборка TypeScript и семь тестов прошли успешно. В сквозной проверке заказ двух билетов по 500 ₽ с льготой 20 % получил сумму 800 ₽. После подтверждения платежа API вернул два билета. При двух одновременных запросах на последние места один заказ был создан, второй получил HTTP 409. Отклонение платежа освободило места для следующей покупки. [Запуск и тестирование](https://github.com/brokenbytheway/HSE-SoftwareSystemArchitectureDesign/blob/lab-3/Lab%20Work%20%E2%84%963/src/README.md)

---

## 6. Дополнительные принципы разработки

### 6.1 BDUF — масштабное проектирование прежде всего

**Что это:** BDUF (Big Design Up Front) - подход, предполагающий детальное проектирование системы до начала её реализации.

**Применимость в проекте:** Для реализации покупки билета необходимо заранее определить жизненный цикл заказа, правила резервирования и освобождения мест, обработку результатов оплаты, структуру данных и взаимодействие компонентов. Эти решения отражены в диаграмме последовательности и модели базы данных. При этом детальное проектирование остальных функций музея, например записи на экскурсии и управления событиями, не требуется для реализации выбранного варианта использования.

**Заключение:** отклоняем BDUF. Вместо детального проектирования всей системы заранее проектируем только те части, которые необходимы для реализации ВИ-01. Это позволяет сократить затраты времени на проектирование и избежать преждевременной детализации функциональности.

### 6.2 SoC — разделение ответственности

**Что это:** SoC (Separation of Concerns) - принцип разделения программы на отдельные части, каждая из которых отвечает за определённый круг задач.

**Применимость в проекте:** Ответственность распределена между компонентами системы. `SalesController` отвечает за обработку HTTP-запросов и проверку подписи уведомления от платёжного сервиса, `SalesService` управляет сценарием покупки, `PricingService` рассчитывает стоимость билетов, `TicketRepository` выполняет операции с базой данных, а `JobPublisher` отвечает за постановку задач передачи билетов на турникеты.

**Заключение:** применяем SoC. Разделение ответственности уменьшает связанность компонентов, упрощает сопровождение и позволяет изменять и тестировать отдельные части системы независимо. Например, изменение формата подписи платёжного уведомления не требует изменения логики расчёта стоимости или выпуска билетов.

### 6.3 MVP — минимально жизнеспособный продукт

**Что это:** MVP (Minimum Viable Product) - минимальная версия продукта, содержащая функциональность, достаточную для решения основной задачи пользователя и получения обратной связи.

**Применимость в проекте:** В качестве основной задачи первой версии выбрана покупка билета онлайн. В учебной реализации можно выбрать параметры посещения, рассчитать стоимость с учётом скидки, зарезервировать места, создать заказ, имитировать оплату и получить коды выпущенных билетов. Запись на экскурсии, управление событиями и другие функции музея оставлены для следующих этапов разработки.

**Заключение:** применяем подход MVP при определении объёма первой версии системы. Это позволяет сосредоточиться на основной потребности посетителя, проверить работоспособность ключевого сценария и создать основу для дальнейшего расширения системы. Текущая учебная реализация демонстрирует этот сценарий, но не является полноценным продуктом, готовым к эксплуатации.

### 6.4 PoC — доказательство концепции

**Что это:** PoC (Proof of Concept) - экспериментальная проверка работоспособности конкретного технического решения с заранее определённым критерием успеха.

**Применимость в проекте:** Проверяется гипотеза о том, что атомарное резервирование мест с помощью условного SQL-запроса `UPDATE` позволяет предотвратить двойную продажу билетов. Для этого реализован сквозной тест, одновременно отправляющий два HTTP-запроса на покупку последних двух мест одного сеанса. Критерием успеха является создание только одного заказа: один запрос должен получить `HTTP 201 Created`, а второй - `HTTP 409 Conflict` с кодом `SLOT_UNAVAILABLE`.

**Заключение:** применяем PoC. Проведённый тест подтвердил работоспособность выбранного технического решения в окружении PGlite. Это позволяет снизить технические риски перед переходом к целевой инфраструктуре. Для дополнительного подтверждения результат следует проверить при использовании отдельного сервера PostgreSQL.
