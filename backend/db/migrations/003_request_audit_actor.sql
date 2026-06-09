CREATE OR REPLACE FUNCTION fn_audit_request_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO audit_log(actor_id, entity_type, entity_id, action, payload)
    VALUES (
        coalesce(NEW.decided_by, OLD.decided_by),
        'request',
        NEW.id,
        TG_OP,
        jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW))
    );
    RETURN NEW;
END;
$$;
