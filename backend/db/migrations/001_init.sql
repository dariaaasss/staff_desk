CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE employee_status AS ENUM ('active', 'inactive');
CREATE TYPE request_kind AS ENUM ('vacation', 'sick_leave', 'business_trip', 'remote_work');
CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(120) NOT NULL CHECK (length(trim(name)) > 0),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    age SMALLINT CHECK (age IS NULL OR age BETWEEN 1 AND 150),
    role user_role NOT NULL DEFAULT 'user',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE departments (
    id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE positions (
    id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    title VARCHAR(120) NOT NULL UNIQUE,
    grade VARCHAR(40) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE employees (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    department_id SMALLINT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    position_id SMALLINT NOT NULL REFERENCES positions(id) ON DELETE RESTRICT,
    full_name VARCHAR(160) NOT NULL CHECK (length(trim(full_name)) > 0),
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    hire_date DATE NOT NULL,
    salary NUMERIC(12, 2),
    status employee_status NOT NULL DEFAULT 'active',
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE staff_requests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    kind request_kind NOT NULL,
    date_from DATE NOT NULL,
    date_to DATE NOT NULL,
    reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
    status request_status NOT NULL DEFAULT 'pending',
    decision_comment TEXT NOT NULL DEFAULT '',
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (date_to >= date_from)
);

CREATE TABLE audit_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id BIGINT,
    action VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_employees_department ON employees(department_id);
CREATE INDEX idx_employees_position ON employees(position_id);
CREATE INDEX idx_employees_status ON employees(status);
CREATE INDEX idx_staff_requests_employee ON staff_requests(employee_id);
CREATE INDEX idx_staff_requests_status ON staff_requests(status);

CREATE VIEW v_public_employees AS
SELECT
    e.id,
    e.user_id,
    e.department_id,
    d.slug AS department_slug,
    d.name AS department_name,
    e.position_id,
    p.slug AS position_slug,
    p.title AS position_title,
    e.full_name,
    e.email,
    e.phone,
    e.hire_date,
    e.status,
    count(r.id) FILTER (WHERE r.status = 'pending') AS active_requests,
    e.created_at,
    e.updated_at
FROM employees e
JOIN departments d ON d.id = e.department_id
JOIN positions p ON p.id = e.position_id
LEFT JOIN staff_requests r ON r.employee_id = e.id
GROUP BY e.id, d.id, p.id;

CREATE VIEW v_employee_requests AS
SELECT
    r.id,
    r.employee_id,
    e.full_name AS employee_name,
    d.name AS department_name,
    p.title AS position_title,
    r.kind,
    r.date_from,
    r.date_to,
    r.reason,
    r.status,
    r.decision_comment,
    r.decided_by,
    r.created_at,
    r.updated_at
FROM staff_requests r
JOIN employees e ON e.id = r.employee_id
JOIN departments d ON d.id = e.department_id
JOIN positions p ON p.id = e.position_id;

CREATE VIEW v_department_stats AS
SELECT
    d.id,
    d.slug,
    d.name,
    count(e.id) FILTER (WHERE e.status = 'active') AS active_employees,
    count(r.id) FILTER (WHERE r.status = 'pending') AS pending_requests
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
LEFT JOIN staff_requests r ON r.employee_id = e.id
GROUP BY d.id;

CREATE FUNCTION fn_search_employees(p_query TEXT)
RETURNS SETOF v_public_employees
LANGUAGE sql
STABLE
AS $$
    SELECT *
    FROM v_public_employees
    WHERE coalesce(trim(p_query), '') = ''
       OR full_name ILIKE '%' || trim(p_query) || '%'
       OR email ILIKE '%' || trim(p_query) || '%'
       OR department_name ILIKE '%' || trim(p_query) || '%'
       OR position_title ILIKE '%' || trim(p_query) || '%'
    ORDER BY full_name;
$$;

CREATE FUNCTION fn_department_employee_count(p_department_id BIGINT)
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
    SELECT count(*) FROM employees WHERE department_id = p_department_id AND status = 'active';
$$;

CREATE FUNCTION fn_employee_active_request_count(p_employee_id BIGINT)
RETURNS BIGINT
LANGUAGE sql
STABLE
AS $$
    SELECT count(*) FROM staff_requests WHERE employee_id = p_employee_id AND status = 'pending';
$$;

CREATE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE FUNCTION fn_validate_email()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.email = lower(trim(NEW.email));
    IF NEW.email !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$' THEN
        RAISE EXCEPTION 'invalid email';
    END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION fn_audit_employee_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    actor BIGINT;
BEGIN
    actor = coalesce(NEW.updated_by, NEW.created_by, OLD.updated_by);
    INSERT INTO audit_log(actor_id, entity_type, entity_id, action, payload)
    VALUES (
        actor,
        'employee',
        coalesce(NEW.id, OLD.id),
        TG_OP,
        jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW))
    );
    RETURN coalesce(NEW, OLD);
END;
$$;

CREATE FUNCTION fn_audit_request_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO audit_log(actor_id, entity_type, entity_id, action, payload)
    VALUES (
        NEW.decided_by,
        'request',
        NEW.id,
        TG_OP,
        jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW))
    );
    RETURN NEW;
END;
$$;

CREATE PROCEDURE sp_transfer_employee(p_employee_id BIGINT, p_department_id SMALLINT, p_position_id SMALLINT, p_actor_id BIGINT)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_actor_id AND role = 'admin') THEN
        RAISE EXCEPTION 'admin role required';
    END IF;

    UPDATE employees
    SET department_id = p_department_id, position_id = p_position_id, updated_by = p_actor_id
    WHERE id = p_employee_id AND status = 'active';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'active employee not found';
    END IF;
END;
$$;

CREATE PROCEDURE sp_set_request_status(p_request_id BIGINT, p_status request_status, p_comment TEXT, p_actor_id BIGINT)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_actor_id AND role = 'admin') THEN
        RAISE EXCEPTION 'admin role required';
    END IF;

    UPDATE staff_requests
    SET status = p_status, decision_comment = coalesce(p_comment, ''), decided_by = p_actor_id
    WHERE id = p_request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'request not found';
    END IF;
END;
$$;

CREATE PROCEDURE sp_deactivate_employee(p_employee_id BIGINT, p_actor_id BIGINT)
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_actor_id AND role = 'admin') THEN
        RAISE EXCEPTION 'admin role required';
    END IF;

    UPDATE employees
    SET status = 'inactive', updated_by = p_actor_id
    WHERE id = p_employee_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'employee not found';
    END IF;
END;
$$;

CREATE TRIGGER tg_users_validate_email
BEFORE INSERT OR UPDATE OF email ON users
FOR EACH ROW EXECUTE FUNCTION fn_validate_email();

CREATE TRIGGER tg_employees_validate_email
BEFORE INSERT OR UPDATE OF email ON employees
FOR EACH ROW EXECUTE FUNCTION fn_validate_email();

CREATE TRIGGER tg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER tg_employees_updated_at
BEFORE UPDATE ON employees
FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER tg_staff_requests_updated_at
BEFORE UPDATE ON staff_requests
FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER tg_audit_employee_changes
AFTER INSERT OR UPDATE OR DELETE ON employees
FOR EACH ROW EXECUTE FUNCTION fn_audit_employee_changes();

CREATE TRIGGER tg_audit_request_changes
AFTER INSERT OR UPDATE ON staff_requests
FOR EACH ROW EXECUTE FUNCTION fn_audit_request_changes();
