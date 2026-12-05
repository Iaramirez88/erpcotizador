FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# System deps:
# - tesseract-ocr + spanish language data (spa)
# - poppler-utils (optional; pdf2image needs it, but we also have PyMuPDF fallback)
# - some common runtime libs used by image/OCR tooling
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-spa \
    poppler-utils \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    libgl1 \
    libgomp1 \
  && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . ./

# Ejecutar como usuario no-root (Trivy DS-0002) y healthcheck (DS-0026).
RUN useradd -u 1000 -m -s /bin/false ocr \
  && chown -R ocr:ocr /app
USER ocr
ENV HOME=/home/ocr

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import socket; socket.create_connection(('localhost',8001), timeout=5)"

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
