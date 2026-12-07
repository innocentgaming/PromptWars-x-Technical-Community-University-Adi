# MediStock AI — Unified Production Readiness Gate
$ErrorActionPreference = "Stop"

Write-Host "=== 1. Backend Static Analysis & Security Audit ==="
.\backend\.venv\Scripts\ruff.exe check backend\app backend\main.py backend\tests
.\backend\.venv\Scripts\pip-audit.exe -r backend\requirements.txt

Write-Host "=== 2. Alembic Migration Roundtrip ==="
Push-Location backend
$env:DATABASE_URL = "sqlite:///./gate_mig.db"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\alembic.exe downgrade base
.\.venv\Scripts\alembic.exe upgrade head
Remove-Item gate_mig.db -Force -ErrorAction SilentlyContinue
Pop-Location

Write-Host "=== 3. Backend Regression & Coverage ==="
Push-Location backend
.\.venv\Scripts\pytest.exe --cov=app --cov-report=term-missing -v
Pop-Location

Write-Host "=== 4. Frontend Security Audit, Lint, Tests & Production Build ==="
Push-Location frontend
npm audit --audit-level=high
npm run lint
npx vitest run --coverage --file-parallelism=false
npm run build
Pop-Location

Write-Host "=== 5. External Infrastructure Check ==="
foreach ($cmd in @("docker", "redis-server", "psql", "nvda")) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) {
    Write-Host "$cmd : AVAILABLE"
  } else {
    Write-Host "$cmd : BLOCKED / NOT_FOUND"
  }
}
