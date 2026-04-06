# ── Stage 1: Next.js 빌드 ──────────────────────────────────────────────────────
FROM node:22-slim AS builder
WORKDIR /app/frontend

# 의존성 설치 (캐시 최적화)
COPY frontend/package*.json ./
RUN npm ci

# 소스 복사 및 빌드
COPY frontend/ ./
RUN npm run build

# ── Stage 2: 실행 환경 ────────────────────────────────────────────────────────
FROM node:22-slim AS runner
WORKDIR /app/frontend

# Python 3 + 빌드 도구 설치
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    python-is-python3 \
    build-essential \
    libffi-dev \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Python 가상환경 생성 후 패키지 설치 (--break-system-packages 대신 venv 사용)
COPY wp-auto-blog/requirements.txt /tmp/requirements.txt
RUN python3 -m venv /app/venv && \
    /app/venv/bin/pip install --no-cache-dir --upgrade pip && \
    /app/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt

# venv의 python/pip을 기본 경로로 설정
ENV PATH="/app/venv/bin:$PATH"

# wp-auto-blog 복사 (frontend의 ../wp-auto-blog 경로로 참조됨)
COPY wp-auto-blog/ /app/wp-auto-blog/

# Next.js standalone 빌드 결과 복사
COPY --from=builder /app/frontend/.next/standalone ./
COPY --from=builder /app/frontend/.next/static ./.next/static
COPY --from=builder /app/frontend/public ./public

# content 디렉토리 생성 (Railway 영구 볼륨 마운트 포인트)
RUN mkdir -p /app/frontend/content

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

EXPOSE 3000

CMD ["node", "server.js"]
