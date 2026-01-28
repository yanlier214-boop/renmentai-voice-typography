// --- 配置 ---
const STATE = {
    sensitivity: 15.0, 
    threshold: 0.05,   
    silenceDelay: 300, 
    axes: {
        wght: { min: 100, max: 900 }, 
        wdth: { min: 50,  max: 200 },  
        HGHT: { min: 0,   max: 1000 }, 
        LNK1: { min: 0,   max: 100 }, 
        opsz: { min: 10,  max: 144 }
    }
};

let audioContext, analyser, dataArray;
let isRunning = false;
let currentIndex = 0;
let lastSilenceTime = 0;
let isSpeaking = false; 

// 默认参数
let charParams = [0, 1, 2, 3].map(() => ({
    wght: STATE.axes.wght.min,
    wdth: STATE.axes.wdth.min,
    HGHT: STATE.axes.HGHT.min,
    LNK1: STATE.axes.LNK1.min,
    opsz: STATE.axes.opsz.min
}));

const els = {
    chars: [
        document.getElementById('char-0'),
        document.getElementById('char-1'),
        document.getElementById('char-2'),
        document.getElementById('char-3')
    ],
    volBar: document.getElementById('volume-bar'),
    status: document.getElementById('status-text'),
    threshLine: document.getElementById('threshold-line'),
    overlay: document.getElementById('start-overlay')
};

// --- 🔥 点击遮罩层启动 ---
els.overlay.addEventListener('click', async () => {
    try {
        els.status.innerText = "Requesting Mic...";
        
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        isRunning = true;
        
        // 隐藏遮罩层
        els.overlay.style.opacity = 0;
        setTimeout(() => els.overlay.style.display = 'none', 500);
        
        els.status.innerText = "Listening...";
        els.status.style.color = "#0f0";
        
        loop(); // 开始循环
        
    } catch (e) {
        console.error(e);
        alert("无法启动麦克风，请检查浏览器权限！");
    }
});

// --- 循环 ---
function loop() {
    requestAnimationFrame(loop);
    if (!isRunning) return;

    analyser.getByteTimeDomainData(dataArray);
    
    // RMS
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
        const v = (dataArray[i] - 128) / 128;
        sum += v * v;
    }
    const rawVol = Math.sqrt(sum / dataArray.length);
    let vol = Math.min(rawVol * STATE.sensitivity, 1);
    
    // UI
    if (els.volBar) els.volBar.style.width = (vol * 100) + "%";

    const now = Date.now();

    if (vol > STATE.threshold) {
        isSpeaking = true;
        lastSilenceTime = now;
        if (currentIndex < 4) updateCharState(vol);
    } else {
        if (isSpeaking && (now - lastSilenceTime > STATE.silenceDelay)) {
            isSpeaking = false;
            if (currentIndex < 4) {
                currentIndex++;
                updateUIClasses();
            }
        }
    }
    renderFonts();
}

function updateCharState(vol) {
    const p = charParams[currentIndex];
    const a = STATE.axes;
    
    p.wght = map(vol, 0, 1, a.wght.min, a.wght.max);
    p.wdth = map(vol, 0, 1, a.wdth.min, a.wdth.max);
    p.HGHT = map(vol, 0, 1, a.HGHT.min, a.HGHT.max);
    p.LNK1 = vol > 0.1 ? a.LNK1.max : a.LNK1.min; // 强制连笔
    p.opsz = map(vol, 0, 1, a.opsz.min, a.opsz.max);
}

function renderFonts() {
    for (let i = 0; i < 4; i++) {
        const p = charParams[i];
        const setting = `
            "wght" ${Math.round(p.wght)}, 
            "wdth" ${Math.round(p.wdth)}, 
            "HGHT" ${Math.round(p.HGHT)}, 
            "LNK1" ${Math.round(p.LNK1)}, 
            "opsz" ${Math.round(p.opsz)}
        `;
        els.chars[i].style.fontVariationSettings = setting;
    }
}

function updateUIClasses() {
    els.chars.forEach((el, i) => {
        el.classList.remove('active', 'done');
        if (i === currentIndex) el.classList.add('active');
        if (i < currentIndex) el.classList.add('done');
    });
}

function map(val, inMin, inMax, outMin, outMax) {
    return (val - inMin) * (outMax - outMin) / (inMax - inMin) + outMin;
}

// 绑定滑块
document.getElementById('sens-slider').oninput = (e) => STATE.sensitivity = parseFloat(e.target.value);
document.getElementById('thresh-slider').oninput = (e) => {
    STATE.threshold = parseFloat(e.target.value);
    document.getElementById('threshold-line').style.left = (STATE.threshold * 100) + "%";
};

// 视觉测试按钮
document.getElementById('test-max-btn').addEventListener('click', (e) => {
    e.stopPropagation(); // 不触发麦克风逻辑
    const maxSetting = `"wght" 900, "wdth" 200, "HGHT" 1000, "LNK1" 100, "opsz" 144`;
    els.chars.forEach(c => c.style.fontVariationSettings = maxSetting);
    setTimeout(() => { renderFonts(); }, 500); // 0.5秒后恢复
});