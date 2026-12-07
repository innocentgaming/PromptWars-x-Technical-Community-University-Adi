from sqlalchemy.orm import Session

from app.models import AuditLog


def log_audit(
    db: Session,
    *,
    actor: str,
    actor_role: str,
    action: str,
    entity_type: str,
    entity_id: str | int,
    details: str,
) -> AuditLog:
    entry = AuditLog(
        actor=actor,
        actor_role=actor_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        details=details,
    )
    db.add(entry)
    return entry
