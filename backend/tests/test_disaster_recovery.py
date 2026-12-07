import sqlite3

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import AuditLog, HealthcareFacility, Inventory, MedicineBatch
from app.seed import seed_database


def test_sqlite_backup_and_restore_preserves_inventory_and_audit_logs(tmp_path):
    primary_path = tmp_path / "primary.db"
    backup_path = tmp_path / "backup.db"

    engine = create_engine(f"sqlite:///{primary_path}", connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_database(db, force=True)

    orig_facilities = db.query(HealthcareFacility).count()
    orig_inv = db.query(Inventory).count()
    orig_batches = db.query(MedicineBatch).count()
    orig_audits = db.query(AuditLog).count()
    db.close()
    engine.dispose()

    # Perform online SQLite backup
    src_conn = sqlite3.connect(primary_path)
    dst_conn = sqlite3.connect(backup_path)
    with dst_conn:
        src_conn.backup(dst_conn)
    src_conn.close()
    dst_conn.close()

    # Simulate primary loss & restore from backup
    primary_path.unlink()
    assert not primary_path.exists()
    backup_path.replace(primary_path)

    restored_engine = create_engine(f"sqlite:///{primary_path}", connect_args={"check_same_thread": False})
    RestoredSession = sessionmaker(autocommit=False, autoflush=False, bind=restored_engine)
    rdb = RestoredSession()
    assert rdb.query(HealthcareFacility).count() == orig_facilities
    assert rdb.query(Inventory).count() == orig_inv
    assert rdb.query(MedicineBatch).count() == orig_batches
    assert rdb.query(AuditLog).count() == orig_audits
    rdb.close()
    restored_engine.dispose()


def test_readiness_check_handles_db_outage_and_recovery(client, monkeypatch):
    import main as main_mod

    class BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise RuntimeError("DB unreachable")

        def close(self):
            pass

    orig_session = main_mod.SessionLocal
    monkeypatch.setattr(main_mod, "SessionLocal", lambda: BrokenSession())
    r_down = client.get("/api/ready")
    assert r_down.status_code == 503
    assert r_down.json()["status"] == "unready"

    monkeypatch.setattr(main_mod, "SessionLocal", orig_session)
    r_up = client.get("/api/ready")
    assert r_up.status_code == 200
    assert r_up.json()["status"] == "ready"
