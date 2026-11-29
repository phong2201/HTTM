FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Cài thư viện backend (nhẹ, không cần kéo toàn bộ stack ML lên server web)
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Mã nguồn backend + SQLite DB sẵn dữ liệu + metadata/biểu đồ các lần chạy
COPY backend /app/backend
COPY data_scientist/runs /app/data_scientist/runs

WORKDIR /app/backend

EXPOSE 8000

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
