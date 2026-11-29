FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Cài thư viện backend + Kaggle CLI (nhẹ, không cần kéo numpy/pandas/scikit-learn lên server web)
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt kaggle==1.6.17

# Mã nguồn backend + script pipeline đẩy lên Kaggle + SQLite DB sẵn dữ liệu + metadata/biểu đồ
COPY backend /app/backend
COPY data_scientist/hm_pipeline /app/data_scientist/hm_pipeline
COPY data_scientist/runs /app/data_scientist/runs

WORKDIR /app/backend

EXPOSE 8000

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
