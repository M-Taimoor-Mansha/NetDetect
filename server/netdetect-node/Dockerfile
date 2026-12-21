# syntax=docker/dockerfile:1

# Stage 1: Build static Go binary
FROM golang:1.24-alpine AS builder

WORKDIR /src

RUN apk add --no-cache ca-certificates

COPY go.mod go.sum ./
RUN go mod download

COPY cmd/ ./cmd/
COPY internal/ ./internal/

RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/netdetect-node ./cmd/server

# Stage 2: Minimal non-root runtime image
FROM alpine:3.21

RUN apk add --no-cache ca-certificates wget \
  && addgroup -S -g 10001 netdetect \
  && adduser -S -u 10001 -G netdetect netdetect

COPY --from=builder /out/netdetect-node /usr/local/bin/netdetect-node

USER 10001:10001

ENV PORT=8080

EXPOSE 8080/tcp
EXPOSE 10000-10100/udp

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:${PORT}/health || exit 1

ENTRYPOINT ["/usr/local/bin/netdetect-node"]
