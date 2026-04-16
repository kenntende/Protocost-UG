# Scrapping Project

This project contains:
- `catalog-api` (FastAPI service)
- `ingestion-worker` (Celery worker + scraping CLI)
- shared package code in `packages/protocost-shared`

## Major Commands (run from project root)

### 1) Create and activate virtual environment
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 2) Install project dependencies (editable packages)
```bash
pip install -r requirements-dev.txt
```

### 3) Start local infrastructure (Postgres, Redis, Meilisearch)
```bash
docker compose -f infra/docker-compose.yml up -d
```

### 4) Configure environment variables
```bash
cp infra/.env.example .env
```

### 5) Run Catalog API
```bash
uvicorn protocost_catalog_api.main:app --reload --port 8000
```

### 6) Run Celery worker
```bash
celery -A protocost_workers.celery_app:celery_app worker --loglevel=info
```

### 7) Run a one-off scrape
```bash
protocost-scrape --vendor bbiri-centre
```

Optional (custom query example):
```bash
protocost-scrape --vendor bbiri-centre --query "esp32 sensor"
```

## Useful Checks

Stop infrastructure:
```bash
docker compose -f infra/docker-compose.yml down
```

View API docs:
- Catalog API: <http://localhost:8000/docs>

Useful catalog endpoints:
- Vendor search: <http://localhost:8000/v1/components/search?vendor_slug=bbiri-centre&q=esp32>
- Cross-vendor compare: <http://localhost:8000/v1/components/compare?q=esp32>

## Projects & BOM Flow

1) Create a project
```bash
curl -X POST "http://localhost:8000/v1/bom/projects" \
  -H "Content-Type: application/json" \
  -d '{"name":"Smart Irrigation Controller","notes":"MVP build"}'
```

2) Get vendor options for a component query
```bash
curl "http://localhost:8000/v1/bom/projects/<project_id>/options?q=esp32"
```

3) Add selected item to BOM
```bash
curl -X POST "http://localhost:8000/v1/bom/projects/<project_id>/items" \
  -H "Content-Type: application/json" \
  -d '{
    "name":"ESP32 Dev Board",
    "quantity":2
  }'
```

4) View project BOM + totals
```bash
curl "http://localhost:8000/v1/bom/projects/<project_id>"
```

5) Mark project as complete
```bash
curl -X PATCH "http://localhost:8000/v1/bom/projects/<project_id>/complete"
```

6) Update a BOM item
```bash
curl -X PATCH "http://localhost:8000/v1/bom/projects/<project_id>/items/<item_id>" \
  -H "Content-Type: application/json" \
  -d '{"quantity":3}'
```

7) Delete a BOM item
```bash
curl -X DELETE "http://localhost:8000/v1/bom/projects/<project_id>/items/<item_id>"
```

8) Auto-add the cheapest vendor option for a query
```bash
curl -X POST "http://localhost:8000/v1/bom/projects/<project_id>/items/auto-cheapest" \
  -H "Content-Type: application/json" \
  -d '{"q":"esp32","quantity":2}'
```

9) Add multiple components in one request (pre-selected)
```bash
curl -X POST "http://localhost:8000/v1/bom/projects/<project_id>/items/bulk" \
  -H "Content-Type: application/json" \
  -d '{
    "items":[
      {
        "name":"ESP32 Dev Board",
        "quantity":2
      },
      {
        "name":"DHT11 Sensor",
        "quantity":3
      }
    ]
  }'
```

10) Auto-add cheapest options for multiple queries
```bash
curl -X POST "http://localhost:8000/v1/bom/projects/<project_id>/items/auto-cheapest/bulk" \
  -H "Content-Type: application/json" \
  -d '{
    "components":[
      {"q":"esp32","quantity":2},
      {"q":"dht11","quantity":3},
      {"q":"breadboard","quantity":1}
    ]
  }'
```
