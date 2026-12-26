FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Optional: uncomment to bake psycopg/pgvector inside container
RUN pip install --no-cache-dir "psycopg[binary]>=3.2.0" "pgvector>=0.3.5"

COPY app ./app
COPY sql ./sql

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
