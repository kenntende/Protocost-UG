from celery import Celery

celery_app = Celery(
    "protocost",
    broker="redis://localhost:6379/0",
    backend="redis://localhost:6379/1",
    include=["protocost_workers.tasks.ingestion"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Africa/Kampala",
    enable_utc=True,
)
