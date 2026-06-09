INSERT INTO departments(slug, name, description) VALUES
    ('administration', 'Администрация', 'Общее управление организацией'),
    ('accounting', 'Бухгалтерия', 'Финансовый учет и отчетность'),
    ('it', 'ИТ-отдел', 'Поддержка информационных систем'),
    ('sales', 'Отдел продаж', 'Работа с клиентами и договорами');

INSERT INTO positions(slug, title, grade, description) VALUES
    ('employee', 'Служащий', 'base', 'Базовая должность служащего'),
    ('specialist', 'Специалист', 'middle', 'Исполнение профильных задач отдела'),
    ('senior-specialist', 'Ведущий специалист', 'senior', 'Сложные задачи и наставничество'),
    ('manager', 'Руководитель отдела', 'lead', 'Управление отделом и согласование заявок');

INSERT INTO employees(department_id, position_id, full_name, email, phone, hire_date, salary, status)
SELECT d.id, p.id, 'Иванова Мария Сергеевна', 'ivanova@example.com', '+7 900 100-10-01', DATE '2022-04-12', 85000, 'active'
FROM departments d, positions p
WHERE d.slug = 'accounting' AND p.slug = 'specialist';

INSERT INTO employees(department_id, position_id, full_name, email, phone, hire_date, salary, status)
SELECT d.id, p.id, 'Петров Алексей Игоревич', 'petrov@example.com', '+7 900 100-10-02', DATE '2021-09-03', 110000, 'active'
FROM departments d, positions p
WHERE d.slug = 'it' AND p.slug = 'senior-specialist';

INSERT INTO employees(department_id, position_id, full_name, email, phone, hire_date, salary, status)
SELECT d.id, p.id, 'Смирнова Ольга Андреевна', 'smirnova@example.com', '+7 900 100-10-03', DATE '2023-02-20', 78000, 'active'
FROM departments d, positions p
WHERE d.slug = 'sales' AND p.slug = 'employee';

INSERT INTO employees(department_id, position_id, full_name, email, phone, hire_date, salary, status)
SELECT d.id, p.id, 'Кузнецов Дмитрий Павлович', 'kuznetsov@example.com', '+7 900 100-10-04', DATE '2020-06-15', 130000, 'active'
FROM departments d, positions p
WHERE d.slug = 'administration' AND p.slug = 'manager';
