CREATE TABLE ticket_types (
    id uuid PRIMARY KEY,
    name varchar(100) NOT NULL UNIQUE,
    description varchar(500),
    is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE tariffs (
    id uuid PRIMARY KEY,
    ticket_type_id uuid NOT NULL REFERENCES ticket_types(id),
    price numeric(10, 2) NOT NULL CHECK (price > 0),
    valid_from date NOT NULL,
    valid_to date,
    CHECK (valid_to IS NULL OR valid_to >= valid_from)
);

CREATE TABLE discount_rules (
    id uuid PRIMARY KEY,
    benefit_code varchar(50) NOT NULL UNIQUE,
    title varchar(100) NOT NULL,
    discount_percent numeric(5, 2) NOT NULL CHECK (discount_percent BETWEEN 0 AND 100),
    valid_from date NOT NULL,
    valid_to date,
    CHECK (valid_to IS NULL OR valid_to >= valid_from)
);

CREATE TABLE discount_rule_ticket_types (
    discount_rule_id uuid NOT NULL REFERENCES discount_rules(id),
    ticket_type_id uuid NOT NULL REFERENCES ticket_types(id),
    PRIMARY KEY (discount_rule_id, ticket_type_id)
);

CREATE TABLE time_slots (
    id uuid PRIMARY KEY,
    visit_date date NOT NULL,
    start_time time NOT NULL,
    end_time time NOT NULL,
    capacity integer NOT NULL CHECK (capacity > 0),
    sold integer NOT NULL DEFAULT 0 CHECK (sold >= 0 AND sold <= capacity),
    UNIQUE (visit_date, start_time),
    CHECK (end_time > start_time)
);

CREATE TABLE orders (
    id uuid PRIMARY KEY,
    time_slot_id uuid NOT NULL REFERENCES time_slots(id),
    ticket_type_id uuid NOT NULL REFERENCES ticket_types(id),
    discount_rule_id uuid REFERENCES discount_rules(id),
    quantity integer NOT NULL CHECK (quantity > 0),
    base_amount numeric(10, 2) NOT NULL CHECK (base_amount >= 0),
    discount_amount numeric(10, 2) NOT NULL CHECK (discount_amount >= 0),
    total_amount numeric(10, 2) NOT NULL CHECK (total_amount >= 0),
    status varchar(20) NOT NULL CHECK (status IN ('PENDING', 'PAID', 'CANCELED')),
    expires_at timestamp NOT NULL,
    created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payments (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
    external_payment_id varchar(100) NOT NULL UNIQUE,
    amount numeric(10, 2) NOT NULL CHECK (amount >= 0),
    status varchar(20) NOT NULL CHECK (status IN ('CREATED', 'SUCCEEDED', 'DECLINED')),
    created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at timestamp
);

CREATE TABLE tickets (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders(id),
    code varchar(64) NOT NULL UNIQUE,
    issued_at timestamp NOT NULL,
    turnstile_synced_at timestamp
);
