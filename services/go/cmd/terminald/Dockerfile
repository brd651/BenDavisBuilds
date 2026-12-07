FROM scratch
COPY terminald /terminald
COPY terminal-diagnostic /diagnostic
COPY documents.json /public/documents.json
USER 10002:10002
ENV GOMEMLIMIT=96MiB GOMAXPROCS=1 BDB_TERMINAL_DOCUMENTS=/public/documents.json
ENTRYPOINT ["/terminald"]
