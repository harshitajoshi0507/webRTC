FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod ./
RUN go mod download
COPY . .
RUN go build -o worker

FROM alpine:3.20
WORKDIR /app
COPY --from=builder /app/worker /usr/local/bin/worker
EXPOSE 8080
CMD ["worker"]


