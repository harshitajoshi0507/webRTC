package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "image"
    "image/color"
    "log"
    "math/rand"
    "net/http"
    "os"
    "os/exec"
    "time"

    "github.com/gin-gonic/gin"
    gocv "gocv.io/x/gocv"
)

type StartRequest struct {
    CameraID string `json:"cameraId"`
}

var running = map[string]chan struct{}{}

func main() {
    rand.Seed(time.Now().UnixNano())
    backend := os.Getenv("BACKEND_BASE_URL")
    if backend == "" { backend = "http://localhost:8787" }

    r := gin.Default()

    // Start camera processing loop (simulated)
    r.POST("/start", func(c *gin.Context) {
        var req StartRequest
        if err := c.BindJSON(&req); err != nil || req.CameraID == "" {
            c.JSON(http.StatusBadRequest, gin.H{"error": "cameraId required"})
            return
        }
        // ensure single loop per camera
        if _, exists := running[req.CameraID]; exists {
            c.JSON(200, gin.H{"ok": true, "status": "already-running"})
            return
        }
        stop := make(chan struct{})
        running[req.CameraID] = stop
        go simulateCameraLoop(backend, req.CameraID, stop)
        c.JSON(200, gin.H{"ok": true})
    })

    // Stop loop
    r.POST("/stop", func(c *gin.Context) {
        var req StartRequest
        if err := c.BindJSON(&req); err != nil || req.CameraID == "" {
            c.JSON(http.StatusBadRequest, gin.H{"error": "cameraId required"})
            return
        }
        if stop, exists := running[req.CameraID]; exists {
            close(stop)
            delete(running, req.CameraID)
        }
        c.JSON(200, gin.H{"ok": true})
    })

    r.Run(":8080")
}

func simulateCameraLoop(backend, cameraID string, stop <-chan struct{}) {
    // Lookup camera RTSP URL
    type camResp struct { Id string `json:"id"`; Name string `json:"name"`; RtspUrl string `json:"rtspUrl"` }
    var cam camResp
    if err := getJSON(backend+"/ingest/cameras/"+cameraID, &cam); err != nil || cam.RtspUrl == "" {
        log.Println("failed to get camera", err)
        return
    }

    // Open RTSP
    cap, err := gocv.OpenVideoCapture(cam.RtspUrl)
    if err != nil || !cap.IsOpened() {
        log.Println("cannot open capture", err)
        return
    }
    defer cap.Close()

    // Load Haar cascade
    classifier := gocv.NewCascadeClassifier()
    if ok := classifier.Load("/app/haarcascade_frontalface_default.xml"); !ok {
        log.Println("failed to load cascade")
        return
    }
    defer classifier.Close()

    // Prepare frame and fps calc
    img := gocv.NewMat()
    defer img.Close()
    last := time.Now()

    // Start FFmpeg publisher to MediaMTX (RTSP)
    outRTSP := fmt.Sprintf("rtsp://mediamtx:8554/cam-%s", cameraID)
    ffStdin, ffProc, err := startFFmpegPublisher(outRTSP)
    if err != nil {
        log.Println("ffmpeg start failed:", err)
        return
    }
    defer func(){ _ = ffStdin.Close(); _ = ffProc.Process.Kill() }()

    // Process loop
    for {
        select {
        case <-stop:
            return
        default:
        }
        if ok := cap.Read(&img); !ok || img.Empty() {
            time.Sleep(100 * time.Millisecond)
            continue
        }

        // Convert to grayscale for better detection
        gray := gocv.NewMat()
        gocv.CvtColor(img, &gray, gocv.ColorBGRToGray)
        rects := classifier.DetectMultiScaleWithParams(gray, 1.1, 4, 0, imagePoint(30,30), imagePoint(0,0))
        gray.Close()
        fps := 1.0 / time.Since(last).Seconds()
        last = time.Now()

        // Draw overlays
        for _, r := range rects {
            gocv.Rectangle(&img, r, colorRGB(0,255,0), 2)
        }
        gocv.PutText(&img, "Cam:"+cameraID+" FPS:"+formatFPS(fps), imagePoint(10,20), gocv.FontHersheyPlain, 1.2, colorRGB(255,255,0), 2)

        if len(rects) > 0 {
            _ = postJSON(backend+"/ingest/alerts", map[string]any{
                "cameraId": cameraID,
                "message":  "face detected",
            })
        }

        // Encode frame as JPEG and pipe to ffmpeg
        buf, err := gocv.IMEncode(gocv.JPEGFileExt, img)
        if err == nil {
            bytes := buf.GetBytes()
            // Best-effort write; on error, exit loop
            if _, werr := ffStdin.Write(bytes); werr != nil {
                log.Println("ffmpeg write error:", werr)
                break
            }
            buf.Close()
        }
    }
}
func colorRGB(r,g,b uint8) color.RGBA { return color.RGBA{R:r, G:g, B:b, A:0} }
func imagePoint(x,y int) image.Point { return image.Point{X:x, Y:y} }
func formatFPS(f float64) string { return fmt.Sprintf("%.1f", f) }

func getJSON(url string, out any) error {
    client := &http.Client{ Timeout: 5 * time.Second }
    req, err := http.NewRequest("GET", url, nil)
    if err != nil { return err }
    resp, err := client.Do(req)
    if err != nil { return err }
    defer resp.Body.Close()
    if resp.StatusCode != 200 { return fmt.Errorf("status %d", resp.StatusCode) }
    return json.NewDecoder(resp.Body).Decode(out)
}

// startFFmpegPublisher launches ffmpeg which reads MJPEG from stdin and publishes H264 to RTSP (MediaMTX)
func startFFmpegPublisher(outRTSP string) (*os.File, *exec.Cmd, error) {
    // -re to simulate realtime, -f mjpeg for input from pipe:0, transcode to H264 and publish to RTSP
    args := []string{
        "-re",
        "-f", "mjpeg",
        "-i", "pipe:0",
        "-vf", "fps=15,format=yuv420p",
        "-vcodec", "libx264",
        "-preset", "veryfast",
        "-tune", "zerolatency",
        "-pix_fmt", "yuv420p",
        "-f", "rtsp",
        "-rtsp_transport", "tcp",
        outRTSP,
    }
    cmd := exec.Command("ffmpeg", args...)
    stdin, err := cmd.StdinPipe()
    if err != nil { return nil, nil, err }
    cmd.Stdout = os.Stdout
    cmd.Stderr = os.Stderr
    if err := cmd.Start(); err != nil { return nil, nil, err }
    return stdin.(*os.File), cmd, nil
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



