class HandTracker {
    constructor() {
        this.hands = null;
        this.videoElement = document.getElementById('webcam');
        this.canvasElement = document.getElementById('hand-canvas');
        this.canvasCtx = this.canvasElement.getContext('2d');
        this.isTracking = false;
        this.isSending = false;
        this.modelLoaded = false;
        this.sessionId = 0;
        this.animFrameId = null;
        this.lastErrorTime = 0;
        this.gestureHistory = [];
        this.stableGesture = 'None';

        this.handData = {
            active: false,
            x: 0, y: 0, z: 0,
            gesture: 'None',
            fingerCount: -1,
            isPinching: false,
            pinchStrength: 0,
            handCount: 0,
            speed: 0,
            rotation: 0
        };

        this.prevPosition = { x: 0, y: 0 };
        this.onResultsCallback = null;
    }

    init() {
        return new Promise((resolve, reject) => {
            try {
                if (typeof Hands === 'undefined') {
                    throw new Error('MediaPipe Hands library failed to load from CDN.');
                }
                this.hands = new Hands({
                    locateFile: (file) => {
                        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`;
                    }
                });
                this.hands.setOptions({
                    maxNumHands: 1,
                    modelComplexity: 1,
                    minDetectionConfidence: 0.5,
                    minTrackingConfidence: 0.5,
                    selfieMode: false
                });
                this.hands.onResults((results) => this.onResults(results));
                console.log('[HandTracker] MediaPipe Hands initialized.');
                resolve();
            } catch (err) {
                console.error('[HandTracker] Init failed:', err);
                reject(err);
            }
        });
    }

    _setOverlayMessage(el, iconClass, text) {
        if (!el) return;
        const icon = el.querySelector('i');
        const label = el.querySelector('span');
        if (icon) icon.className = iconClass;
        if (label) label.textContent = text;
    }

    startCamera() {
        if (this.isTracking) return Promise.resolve();

        const loadingEl = document.getElementById('cam-loading');
        const placeholderEl = document.getElementById('cam-placeholder');
        const currentSession = ++this.sessionId;

        if (!this.hands) {
            this._setOverlayMessage(placeholderEl, 'fa-solid fa-triangle-exclamation', 'Hand model unavailable');
            placeholderEl.style.display = 'flex';
            loadingEl.style.display = 'none';
            return Promise.reject(new Error('HandTracker not initialized'));
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            this._setOverlayMessage(placeholderEl, 'fa-solid fa-triangle-exclamation', 'Camera API unavailable');
            placeholderEl.style.display = 'flex';
            loadingEl.style.display = 'none';
            return Promise.reject(new Error('getUserMedia not supported in this browser/context'));
        }

        this._setOverlayMessage(loadingEl, 'fa-solid fa-spinner fa-spin-pulse', 'Starting camera…');
        loadingEl.style.display = 'flex';
        placeholderEl.style.display = 'none';

        return navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
        })
        .then((stream) => {
            if (currentSession !== this.sessionId) {
                stream.getTracks().forEach(t => t.stop());
                return Promise.reject(new Error('Camera start cancelled'));
            }
            this.videoElement.srcObject = stream;
            return new Promise((resolve) => {
                const onReady = () => {
                    this.videoElement.removeEventListener('loadedmetadata', onReady);
                    resolve();
                };
                if (this.videoElement.readyState >= 1) {
                    resolve();
                } else {
                    this.videoElement.addEventListener('loadedmetadata', onReady);
                }
            });
        })
        .then(() => this.videoElement.play())
        .then(() => {
            if (currentSession !== this.sessionId) {
                return Promise.reject(new Error('Camera start cancelled'));
            }
            // Match overlay canvas resolution to the actual camera stream
            if (this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
                this.canvasElement.width = this.videoElement.videoWidth;
                this.canvasElement.height = this.videoElement.videoHeight;
            }
            this.isTracking = true;
            this.gestureHistory = [];
            this.stableGesture = 'None';

            // Keep loading overlay visible until the MediaPipe model finishes initializing
            if (!this.modelLoaded) {
                this._setOverlayMessage(loadingEl, 'fa-solid fa-spinner fa-spin-pulse', 'Loading hand model…');
                loadingEl.style.display = 'flex';
            } else {
                loadingEl.style.display = 'none';
            }
            placeholderEl.style.display = 'none';

            console.log('[HandTracker] Camera started, beginning frame loop.');
            this._sendFrame(currentSession);
        })
        .catch((err) => {
            if (currentSession !== this.sessionId) return Promise.reject(err);
            console.error('[HandTracker] Camera start failed:', err);
            loadingEl.style.display = 'none';
            this._setOverlayMessage(placeholderEl, 'fa-solid fa-video-slash', 'Camera off');
            placeholderEl.style.display = 'flex';
            return Promise.reject(err);
        });
    }

    _sendFrame(sessionId) {
        if (!this.isTracking || sessionId !== this.sessionId) return;

        const scheduleNext = () => {
            if (this.isTracking && sessionId === this.sessionId) {
                this.animFrameId = requestAnimationFrame(() => this._sendFrame(sessionId));
            }
        };

        if (this.isSending) {
            scheduleNext();
            return;
        }

        const videoReady =
            this.videoElement.readyState >= 2 &&
            this.videoElement.videoWidth > 0 &&
            this.videoElement.videoHeight > 0;

        if (videoReady && this.hands) {
            this.isSending = true;
            this.hands.send({ image: this.videoElement })
                .then(() => {
                    this.isSending = false;
                    if (!this.modelLoaded && sessionId === this.sessionId) {
                        this.modelLoaded = true;
                        const loadingEl = document.getElementById('cam-loading');
                        if (loadingEl) loadingEl.style.display = 'none';
                        console.log('[HandTracker] MediaPipe model ready.');
                    }
                    scheduleNext();
                })
                .catch((err) => {
                    this.isSending = false;
                    const now = Date.now();
                    if (now - this.lastErrorTime > 3000) {
                        this.lastErrorTime = now;
                        console.error('[HandTracker] hands.send() failed:', err);
                    }
                    if (!this.modelLoaded && sessionId === this.sessionId) {
                        const loadingEl = document.getElementById('cam-loading');
                        this._setOverlayMessage(loadingEl, 'fa-solid fa-triangle-exclamation', 'Model error — check console');
                        if (loadingEl) loadingEl.style.display = 'flex';
                    }
                    scheduleNext();
                });
        } else {
            scheduleNext();
        }
    }

    stopCamera() {
        this.sessionId++;
        this.isTracking = false;
        this.isSending = false;
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        if (this.videoElement.srcObject) {
            this.videoElement.srcObject.getTracks().forEach(t => t.stop());
            this.videoElement.srcObject = null;
        }
        this.handData.active = false;
        this.handData.handCount = 0;
        this.handData.gesture = 'None';
        this.handData.fingerCount = -1;
        this.handData.isPinching = false;
        this.handData.pinchStrength = 0;
        this.gestureHistory = [];
        this.stableGesture = 'None';
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);

        const loadingEl = document.getElementById('cam-loading');
        if (loadingEl) loadingEl.style.display = 'none';
        const placeholderEl = document.getElementById('cam-placeholder');
        this._setOverlayMessage(placeholderEl, 'fa-solid fa-video-slash', 'Camera off');
        if (placeholderEl) placeholderEl.style.display = 'flex';
    }

    setResultsCallback(cb) {
        this.onResultsCallback = cb;
    }

    onResults(results) {
        if (!this.isTracking) return;

        if (!this.modelLoaded) {
            this.modelLoaded = true;
            const loadingEl = document.getElementById('cam-loading');
            if (loadingEl) loadingEl.style.display = 'none';
        }

        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);

        const drawCheckbox = document.getElementById('check-draw-landmarks');
        const drawOverlay = drawCheckbox ? drawCheckbox.checked : true;
        const handCount = results.multiHandLandmarks ? results.multiHandLandmarks.length : 0;
        this.handData.handCount = handCount;

        if (handCount > 0) {
            this.handData.active = true;
            const landmarks = results.multiHandLandmarks[0];

            if (drawOverlay) {
                this.drawHandOverlay(landmarks);
            }

            const indexKnuckle = landmarks[9];
            // Mirror X to match the mirrored webcam preview
            const mappedX = (0.5 - indexKnuckle.x) * 30;
            const mappedY = -(indexKnuckle.y - 0.5) * 22;

            const wrist = landmarks[0];
            const handSize = this.getDistance2D(wrist, indexKnuckle);
            const sizePct = Math.max(0, Math.min(1, (handSize - 0.08) / (0.24 - 0.08)));
            const mappedZ = (sizePct - 0.5) * 30;

            const dx = mappedX - this.prevPosition.x;
            const dy = mappedY - this.prevPosition.y;
            this.handData.speed = Math.sqrt(dx * dx + dy * dy);

            this.handData.x = mappedX;
            this.handData.y = mappedY;
            this.handData.z = mappedZ;
            this.prevPosition.x = mappedX;
            this.prevPosition.y = mappedY;

            this.processGesture(landmarks);
        } else {
            this.handData.active = false;
            this.handData.gesture = 'None';
            this.handData.fingerCount = -1;
            this.handData.isPinching = false;
            this.handData.pinchStrength = 0;
            this.gestureHistory = [];
            this.stableGesture = 'None';
        }

        if (this.onResultsCallback) {
            this.onResultsCallback(this.handData);
        }
    }

    processGesture(landmarks) {
        const wrist = landmarks[0];
        const handScale = this.getDistance2D(wrist, landmarks[9]) || 0.001;

        const isFingerExtended = (tipIdx, pipIdx, mcpIdx) => {
            const tipToWrist = this.getDistance2D(landmarks[tipIdx], wrist);
            const pipToWrist = this.getDistance2D(landmarks[pipIdx], wrist);
            const mcpToWrist = this.getDistance2D(landmarks[mcpIdx], wrist);
            return tipToWrist > pipToWrist * 1.1 && tipToWrist > mcpToWrist * 1.15;
        };

        const isIndexExtended = isFingerExtended(8, 6, 5);
        const isMiddleExtended = isFingerExtended(12, 10, 9);
        const isRingExtended = isFingerExtended(16, 14, 13);
        const isPinkyExtended = isFingerExtended(20, 18, 17);

        // Scale-invariant 2D thumb extension check (independent of distance & hand side)
        const thumbTipToPinkyMcp = this.getDistance2D(landmarks[4], landmarks[17]);
        const thumbIpToPinkyMcp = this.getDistance2D(landmarks[3], landmarks[17]);
        const thumbTipToIndexMcp = this.getDistance2D(landmarks[4], landmarks[5]);
        const isThumbExtended =
            thumbTipToPinkyMcp > thumbIpToPinkyMcp * 1.08 &&
            thumbTipToIndexMcp > handScale * 0.42;

        let extendedCount = 0;
        if (isThumbExtended) extendedCount++;
        if (isIndexExtended) extendedCount++;
        if (isMiddleExtended) extendedCount++;
        if (isRingExtended) extendedCount++;
        if (isPinkyExtended) extendedCount++;

        this.handData.fingerCount = extendedCount;

        // 2D scale-invariant pinch detection
        const pinchDistance = this.getDistance2D(landmarks[4], landmarks[8]);
        const pinchRatio = pinchDistance / handScale;
        const pinchThreshold = 0.30;

        if (pinchRatio < pinchThreshold) {
            this.handData.isPinching = true;
            this.handData.pinchStrength = Math.max(0, Math.min(1, 1 - (pinchRatio / pinchThreshold)));
        } else {
            this.handData.isPinching = false;
            this.handData.pinchStrength = 0;
        }

        const gestureMap = ['Fist', 'Index Point', 'Peace Sign', 'Three Fingers', 'Four Fingers', 'Open Palm'];
        const rawGesture = gestureMap[extendedCount] || 'Open Palm';

        // Majority-vote smoothing over last 3 frames to prevent flicker
        this.gestureHistory.push(rawGesture);
        if (this.gestureHistory.length > 3) {
            this.gestureHistory.shift();
        }
        const counts = {};
        for (const g of this.gestureHistory) {
            counts[g] = (counts[g] || 0) + 1;
        }
        let bestGesture = this.stableGesture;
        let bestCount = 0;
        for (const [g, c] of Object.entries(counts)) {
            if (c > bestCount) {
                bestCount = c;
                bestGesture = g;
            }
        }
        if (bestCount >= 2 || this.gestureHistory.length === 1) {
            this.stableGesture = bestGesture;
        }
        this.handData.gesture = this.stableGesture;

        const dxr = landmarks[9].x - landmarks[0].x;
        const dyr = landmarks[9].y - landmarks[0].y;
        this.handData.rotation = Math.atan2(dyr, dxr) + Math.PI / 2;
    }

    getDistance2D(p1, p2) {
        return Math.hypot(p1.x - p2.x, p1.y - p2.y);
    }

    getDistance(p1, p2) {
        return Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);
    }

    drawHandOverlay(landmarks) {
        const ctx = this.canvasCtx;
        const width = this.canvasElement.width;
        const height = this.canvasElement.height;

        ctx.strokeStyle = '#00c3ff';
        ctx.lineWidth = 2;
        ctx.fillStyle = '#ff3c6d';

        const toCanvas = (point) => ({
            x: point.x * width,
            y: point.y * height
        });

        const connections = [
            [0, 1], [1, 2], [2, 3], [3, 4],
            [0, 5], [5, 6], [6, 7], [7, 8],
            [9, 10], [10, 11], [11, 12],
            [13, 14], [14, 15], [15, 16],
            [0, 17], [17, 18], [18, 19], [19, 20],
            [5, 9], [9, 13], [13, 17]
        ];

        ctx.beginPath();
        connections.forEach(([i, j]) => {
            const p1 = toCanvas(landmarks[i]);
            const p2 = toCanvas(landmarks[j]);
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
        });
        ctx.stroke();

        landmarks.forEach((point) => {
            const p = toCanvas(point);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, 2 * Math.PI);
            ctx.fill();
        });

        ctx.fillStyle = '#3effa2';
        [4, 8, 12, 16, 20].forEach((tipIdx) => {
            const p = toCanvas(landmarks[tipIdx]);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.5, 0, 2 * Math.PI);
            ctx.fill();
        });
    }
}
window.HandTracker = HandTracker;
