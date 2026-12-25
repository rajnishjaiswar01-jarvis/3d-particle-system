class DashboardUI {
    constructor() {
        this.app = null;

        // Sliders
        this.sliderCount = document.getElementById('slider-particle-count');
        this.sliderSize = document.getElementById('slider-particle-size');
        this.sliderMorph = document.getElementById('slider-morph-speed');
        this.sliderGravity = document.getElementById('slider-gravity');
        this.sliderTurbulence = document.getElementById('slider-turbulence');
        this.toggleCam = document.getElementById('toggle-camera');

        // Slider value readouts
        this.valCount = document.getElementById('val-particle-count');
        this.valSize = document.getElementById('val-particle-size');
        this.valMorph = document.getElementById('val-morph-speed');
        this.valGravity = document.getElementById('val-gravity');
        this.valTurbulence = document.getElementById('val-turbulence');

        // Camera prompt
        this.cameraPrompt = document.getElementById('camera-prompt');
        this.btnEnableCam = document.getElementById('btn-enable-camera');
        this.btnSkipCam = document.getElementById('btn-skip-camera');

        // Tracking badge
        this.trackingStatus = document.getElementById('tracking-status');

        // Telemetry
        this.metricFps = document.getElementById('metric-fps');
        this.metricGesture = document.getElementById('metric-gesture');
        this.metricHands = document.getElementById('metric-hands');
        this.metricPinch = document.getElementById('metric-pinch');

        // Shape dock items
        this.dockItems = document.querySelectorAll('.dock-item');

        // Active shape readout
        this.readoutShape = document.getElementById('readout-shape');

        // Palette chips (theme)
        this.paletteChips = document.querySelectorAll('.palette-chip');

        // Gesture rows
        this.gestureRows = document.querySelectorAll('.g-row');

        // Drawers
        this.drawerLeft = document.getElementById('drawer-left');
        this.drawerRight = document.getElementById('drawer-right');
        this.toggleLeft = document.getElementById('toggle-left');
        this.toggleRight = document.getElementById('toggle-right');

        // System clock (5% Dark Futurism)
        this.sysClock = document.getElementById('sys-clock');

        // Star field canvas (40% Space)
        this.starCanvas = document.getElementById('star-field');
        this.starCtx = null;
        this.stars = [];
    }

    init(appInstance) {
        this.app = appInstance;
        this.bindEvents();
        this.cameraPrompt.style.display = 'flex';
        this.initStarField();
        this.initSystemClock();
        this.animateStars();
    }

    /* ═══════ STAR FIELD (40% Space — core atmospheric element) ═══════ */
    initStarField() {
        if (!this.starCanvas) return;
        this.starCtx = this.starCanvas.getContext('2d');
        this.resizeStarCanvas();
        window.addEventListener('resize', () => this.resizeStarCanvas());

        // Generate stars
        const count = 200;
        this.stars = [];
        for (let i = 0; i < count; i++) {
            this.stars.push({
                x: Math.random() * this.starCanvas.width,
                y: Math.random() * this.starCanvas.height,
                radius: Math.random() * 1.5 + 0.3,
                alpha: Math.random() * 0.8 + 0.2,
                speed: Math.random() * 0.3 + 0.05,
                twinkleSpeed: Math.random() * 0.02 + 0.005,
                twinklePhase: Math.random() * Math.PI * 2,
                hue: Math.random() > 0.85 ? (Math.random() * 60 + 180) : 0, // Some stars have color
                drift: (Math.random() - 0.5) * 0.1
            });
        }
    }

    resizeStarCanvas() {
        if (!this.starCanvas) return;
        this.starCanvas.width = window.innerWidth;
        this.starCanvas.height = window.innerHeight;
    }

    animateStars() {
        if (!this.starCtx) return;
        const ctx = this.starCtx;
        const w = this.starCanvas.width;
        const h = this.starCanvas.height;
        const time = performance.now() * 0.001;

        ctx.clearRect(0, 0, w, h);

        for (const star of this.stars) {
            // Twinkle
            const twinkle = Math.sin(time * star.twinkleSpeed * 60 + star.twinklePhase);
            const alpha = star.alpha * (0.5 + twinkle * 0.5);

            // Slow drift
            star.y -= star.speed * 0.15;
            star.x += star.drift * 0.1;

            // Wrap around
            if (star.y < -2) {
                star.y = h + 2;
                star.x = Math.random() * w;
            }
            if (star.x < -2) star.x = w + 2;
            if (star.x > w + 2) star.x = -2;

            // Draw
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);

            if (star.hue > 0) {
                ctx.fillStyle = `hsla(${star.hue}, 70%, 75%, ${alpha})`;
            } else {
                ctx.fillStyle = `rgba(200, 210, 255, ${alpha})`;
            }
            ctx.fill();

            // Glow for brighter stars
            if (star.radius > 1 && alpha > 0.5) {
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.radius * 3, 0, Math.PI * 2);
                const gradient = ctx.createRadialGradient(
                    star.x, star.y, 0, star.x, star.y, star.radius * 3
                );
                if (star.hue > 0) {
                    gradient.addColorStop(0, `hsla(${star.hue}, 80%, 80%, ${alpha * 0.3})`);
                } else {
                    gradient.addColorStop(0, `rgba(180, 200, 255, ${alpha * 0.3})`);
                }
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.fill();
            }
        }

        requestAnimationFrame(() => this.animateStars());
    }

    /* ═══════ SYSTEM CLOCK (5% Dark Futurism HUD) ═══════ */
    initSystemClock() {
        if (!this.sysClock) return;
        const updateClock = () => {
            const now = new Date();
            const h = String(now.getHours()).padStart(2, '0');
            const m = String(now.getMinutes()).padStart(2, '0');
            const s = String(now.getSeconds()).padStart(2, '0');
            this.sysClock.textContent = `${h}:${m}:${s}`;
        };
        updateClock();
        setInterval(updateClock, 1000);
    }

    bindEvents() {
        // ─ Sliders ─
        this.sliderCount.addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            this.valCount.textContent = val.toLocaleString();
            this.app.particles.updateSettings({ particleCount: val });
        });
        this.sliderSize.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            this.valSize.textContent = val.toFixed(2);
            this.app.particles.updateSettings({ particleSize: val });
        });
        this.sliderMorph.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            this.valMorph.textContent = val.toFixed(2);
            this.app.particles.updateSettings({ morphSpeed: val });
        });
        this.sliderGravity.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            this.valGravity.textContent = val.toFixed(1);
            this.app.particles.updateSettings({ gravity: val });
        });
        this.sliderTurbulence.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            this.valTurbulence.textContent = val.toFixed(2);
            this.app.particles.updateSettings({ turbulence: val });
        });

        // ─ Camera Toggle ─
        this.toggleCam.addEventListener('change', (e) => {
            if (e.target.checked) this.startTracking();
            else this.stopTracking();
        });

        // ─ Camera Prompt ─
        this.btnEnableCam.addEventListener('click', () => {
            this.cameraPrompt.style.display = 'none';
            this.toggleCam.checked = true;
            this.startTracking();
        });
        this.btnSkipCam.addEventListener('click', () => {
            this.cameraPrompt.style.display = 'none';
            this.toggleCam.checked = false;
        });

        // ─ Shape Dock with ripple effect ─
        this.dockItems.forEach((item) => {
            item.addEventListener('click', () => {
                const shape = item.getAttribute('data-shape');
                this.app.particles.morphTo(shape);
                this.setActiveShapeButton(shape);

                // Trigger dock pulse animation
                const pulse = item.querySelector('.dock-pulse');
                if (pulse) {
                    pulse.style.animation = 'none';
                    pulse.offsetHeight; // Force reflow
                    pulse.style.animation = 'dockRipple 0.6s ease-out forwards';
                }
            });
        });

        // ─ Palette Chips (theme) ─
        this.paletteChips.forEach((chip) => {
            chip.addEventListener('click', () => {
                const theme = chip.getAttribute('data-theme');
                this.app.particles.updateSettings({ theme: theme });
                this.paletteChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
            });
        });

        // ─ Gesture Rows ─
        this.gestureRows.forEach((row) => {
            row.addEventListener('click', () => {
                const shape = row.getAttribute('data-shape');
                if (shape) this.app.particles.morphTo(shape);
            });
        });

        // ─ Drawer Toggles ─
        this.toggleLeft.addEventListener('click', () => {
            this.drawerLeft.classList.toggle('collapsed');
        });
        this.toggleRight.addEventListener('click', () => {
            this.drawerRight.classList.toggle('collapsed');
        });
    }

    startTracking() {
        console.log('[UI] Starting camera tracking...');
        this.app.handTracker.startCamera()
            .then(() => {
                console.log('[UI] Camera tracking active.');
                this.setTrackingBadge(true);
            })
            .catch((err) => {
                console.error('[UI] Camera failed:', err);
                this.toggleCam.checked = false;
                this.setTrackingBadge(false);
                alert('Could not access camera. Using mouse/touch controls instead.');
            });
    }

    stopTracking() {
        this.app.handTracker.stopCamera();
        this.setTrackingBadge(false);
    }

    setTrackingBadge(isActive) {
        if (isActive) {
            this.trackingStatus.className = 'status-chip chip-on';
            this.trackingStatus.querySelector('.badge-text').textContent = 'Tracking';
        } else {
            this.trackingStatus.className = 'status-chip chip-off';
            this.trackingStatus.querySelector('.badge-text').textContent = 'Offline';
        }
    }

    setActiveShapeButton(shapeName) {
        this.dockItems.forEach(item => {
            item.classList.toggle('active', item.getAttribute('data-shape') === shapeName);
        });
        if (this.readoutShape) {
            this.readoutShape.textContent = shapeName;
        }
    }

    highlightGestureGuide(gestureName) {
        const idMap = {
            'Fist': 'ref-gesture-0',
            'Index Point': 'ref-gesture-1',
            'Peace Sign': 'ref-gesture-2',
            'Three Fingers': 'ref-gesture-3',
            'Four Fingers': 'ref-gesture-4',
            'Open Palm': 'ref-gesture-5'
        };
        const activeId = idMap[gestureName] || '';
        this.gestureRows.forEach(row => {
            row.classList.toggle('active', row.id === activeId);
        });
    }

    updateTelemetry(fps, gesture, handCount, isPinching) {
        this.metricFps.textContent = Math.round(fps);
        this.metricGesture.textContent = gesture;
        this.metricHands.textContent = handCount;
        this.metricPinch.textContent = isPinching ? 'Yes' : 'No';

        // Update FPS bar width
        const fpsBar = document.querySelector('.fps-bar');
        if (fpsBar) {
            const pct = Math.min(100, (fps / 60) * 100);
            fpsBar.style.width = pct + '%';
        }

        if (handCount > 0) {
            this.highlightGestureGuide(gesture);
        } else {
            this.highlightGestureGuide(null);
        }
    }
}
window.DashboardUI = DashboardUI;
