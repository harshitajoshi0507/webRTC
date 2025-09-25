package main

import (
    "bytes"
    "encoding/json"
    "log"
    "math/rand"
    "net/http"
    "os"
    "time"

    "github.com/gin-gonic/gin"
)

type StartRequest struct {
    CameraID string `json:"cameraId"`
}

func main() {
    rand.Seed(time.Now().UnixNano())
    backend := os.Getenv("BACKEND_BASE_URL")
    if backend == "" { backend = "http://localhost:8787" }

    r := gin.Default()

    // Control endpoint (stub). In a full version, this would manage goroutines per camera.
    r.POST("/start", func(c *gin.Context) {
        var req StartRequest
        if err := c.BindJSON(&req); err != nil || req.CameraID == "" {
            c.JSON(http.StatusBadRequest, gin.H{"error": "cameraId required"})
            return
        }
        go simulateCameraLoop(backend, req.CameraID)
        c.JSON(200, gin.H{"ok": true})
    })

    r.Run(":8080")
}

func simulateCameraLoop(backend, cameraID string) {
    // Simulate emitting alerts periodically
    for i := 0; i < 10; i++ {
        msg := map[string]any{
            "cameraId": cameraID,
            "message":  "face detected",
        }
        if err := postJSON(backend+"/api/alerts", msg); err != nil {
            log.Println("post alert error:", err)
        }
        time.Sleep(3 * time.Second)
    }
}

func postJSON(url string, body any) error {
    client := &http.Client{ Timeout: 5 * time.Second }
    b, _ := json.Marshal(body)
    req, err := http.NewRequest("POST", url, bytes.NewReader(b))
    if err != nil { return err }
    req.Header.Set("Content-Type", "application/json")
    resp, err := client.Do(req)
    if err != nil { return err }
    resp.Body.Close()
    return nil
}



