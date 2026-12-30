// Camera scanning. onCode(text) is called once per new code.
let audioCtx, camOn = false, lastCode = '', lastSeen = 0;

function beep(ok) {
  try {
    audioCtx = audioCtx || new AudioContext();
    const o = audioCtx.createOscillator();
    o.frequency.value = ok ? 1200 : 220;
    o.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + (ok ? 0.1 : 0.4));
    if (navigator.vibrate) navigator.vibrate(ok ? 60 : [200, 80, 200]);
  } catch (e) {}
}

async function startCamera(video, onCode, onError) {
  if (!('BarcodeDetector' in window)) return onError('This browser cannot scan. Use Chrome on Android, or type the code.');
  try {
    audioCtx = audioCtx || new AudioContext();
    const detector = new BarcodeDetector({formats: ['qr_code', 'code_128']});
    video.srcObject = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}});
    video.style.display = 'block';
    await video.play();
    camOn = true;
    const loop = async () => {
      if (!camOn) return;
      try {
        const codes = await detector.detect(video);
        if (codes.length) {
          const code = codes[0].rawValue, now = Date.now();
          const same = code === lastCode && now - lastSeen < 1500;
          lastCode = code; lastSeen = now;
          if (!same) onCode(code);
        }
      } catch (e) {}
      setTimeout(loop, 100);
    };
    loop();
  } catch (e) {
    onError('Camera did not start. Allow the camera, or type the code.');
  }
}

function stopCamera(video) {
  camOn = false;
  if (video.srcObject) video.srcObject.getTracks().forEach(t => t.stop());
  video.srcObject = null;
  video.style.display = 'none';
}
document.addEventListener('visibilitychange', () => { const v = document.querySelector('video'); if (document.hidden && camOn && v) stopCamera(v); });
