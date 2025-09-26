FROM gocv/opencv:latest AS builder
WORKDIR /app
COPY go.mod ./
RUN go mod download
COPY . .
RUN apt-get update && apt-get install -y ffmpeg curl && rm -rf /var/lib/apt/lists/*
RUN go mod tidy && go build -o /usr/local/bin/worker

FROM gocv/opencv:latest
WORKDIR /app
RUN apt-get update && apt-get install -y ffmpeg curl && rm -rf /var/lib/apt/lists/*
COPY --from=builder /usr/local/bin/worker /usr/local/bin/worker
# Fetch Haar cascade at build time (avoid bundling large asset)
RUN curl -L -o /app/haarcascade_frontalface_default.xml \
    https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/haarcascade_frontalface_default.xml
EXPOSE 8080
CMD ["worker"]


