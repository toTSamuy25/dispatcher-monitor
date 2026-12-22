FROM node:22-alpine AS css-build

WORKDIR /src
COPY app/static/scss ./app/static/scss
RUN mkdir -p app/static/css && npx --yes sass app/static/scss/monitor.scss app/static/css/monitor.css --no-source-map

FROM python:3.12-slim AS runtime

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir fastapi "uvicorn[standard]" "psycopg[binary]" pydantic

COPY app ./app
COPY --from=css-build /src/app/static/css/monitor.css ./app/static/css/monitor.css

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]