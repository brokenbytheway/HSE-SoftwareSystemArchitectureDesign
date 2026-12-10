INSERT INTO ticket_types (id, name)
VALUES ('10000000-0000-4000-8000-000000000001', 'Входной билет');

INSERT INTO tariffs (id, ticket_type_id, price, valid_from)
SELECT gen_random_uuid(), id, 500.00, DATE '2030-01-01' FROM ticket_types;

INSERT INTO discount_rules (id, benefit_code, title, discount_percent, valid_from, valid_to)
VALUES ('20000000-0000-4000-8000-000000000001', 'STUDENT', 'Студенческий', 20, '2030-01-01', '2030-12-31');

INSERT INTO discount_rule_ticket_types SELECT d.id, t.id FROM discount_rules d CROSS JOIN ticket_types t;

INSERT INTO time_slots (id, visit_date, start_time, end_time, capacity)
VALUES ('30000000-0000-4000-8000-000000000001', '2030-05-18', '10:00', '11:00', 2);
