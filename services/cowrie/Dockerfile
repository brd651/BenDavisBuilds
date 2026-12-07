# Build context is assembled privately by scripts/terminal/prepare-build.py.
FROM python:3.14.4-slim-trixie@sha256:2409290aa375de35f6492db84c700067d5c4c2aacfaf770c155d7528fb68bcf1 AS dependencies
COPY wheels /wheels
COPY requirements.lock /requirements.lock
RUN python -m pip install --no-cache-dir --no-index --find-links=/wheels --require-hashes --prefix=/deps -r /requirements.lock
FROM python:3.14.4-slim-trixie@sha256:2409290aa375de35f6492db84c700067d5c4c2aacfaf770c155d7528fb68bcf1
COPY --from=dependencies /deps /usr/local
COPY cowrie /app/cowrie
COPY portfolio.py entrypoint.py cowrie.cfg public.json /app/
COPY terminal-diagnostic /diagnostic
RUN python -m compileall -q /app /usr/local/lib/python3.14 && rm -rf /usr/local/lib/python3.14/site-packages/pip* /usr/local/bin/pip* /root/.cache
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app TZ=UTC
WORKDIR /app
USER 10001:10001
# Deliberately no VOLUME, inherited Cowrie image, packaged private key or shell entrypoint.
ENTRYPOINT ["python", "/app/entrypoint.py"]
