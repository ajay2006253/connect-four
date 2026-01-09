let board, currentPlayer, mode;

// --- HIGH-FIDELITY BGM ENGINE ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let bgmBuffer = null;
let bgmSource = null;

/**
 * LOAD THE BGM FILE
 * Fetches your uploaded mp3 and prepares it for looping.
 */
async function loadBGM() {
    try {
        const response = await fetch('game_bgm.mp3');
        const arrayBuffer = await response.arrayBuffer();
        bgmBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    } catch (e) {
        console.error("Audio file failed to load. Check the filename.", e);
    }
}

// Call load immediately so it's ready
loadBGM();

async function initAudio() {
    if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
    }
    playContinuousBGM();
}

/**
 * PLAY CONTINUOUS BGM
 * Plays your mp3 file on a perfect loop with high volume.
 */
function playContinuousBGM() {
    if (bgmSource || !bgmBuffer) return;

    bgmSource = audioCtx.createBufferSource();
    bgmSource.buffer = bgmBuffer;
    bgmSource.loop = true; // This makes it play from start to end forever

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.5, audioCtx.currentTime); // High volume BGM
    
    bgmSource.connect(masterGain);
    masterGain.connect(audioCtx.destination);
    
    bgmSource.start(0);
}

/**
 * REFINED INTERACTIVE SFX
 */
function playSFX(type, options = {}) {
    const now = audioCtx.currentTime;
    const sfxGain = audioCtx.createGain();
    sfxGain.gain.setValueAtTime(0.25, now); // Keep SFX slightly quieter than the music
    sfxGain.connect(audioCtx.destination);

    if (type === 'click') {
        const osc = audioCtx.createOscillator();
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        osc.connect(sfxGain);
        osc.start();
        osc.stop(now + 0.1);
    } 
    else if (type === 'drop') {
        const osc = audioCtx.createOscillator();
        const pitch = 200 + ((5 - options.row) * 15);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(pitch, now);
        osc.frequency.exponentialRampToValueAtTime(pitch / 2, now + 0.3);
        osc.connect(sfxGain);
        osc.start();
        osc.stop(now + 0.3);
    }
    else if (type === 'win') {
        [523.25, 659.25, 783.99].forEach((f, i) => {
            const o = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            o.frequency.setValueAtTime(f, now + (i * 0.1));
            g.gain.setValueAtTime(0.2, now + (i * 0.1));
            g.gain.exponentialRampToValueAtTime(0.01, now + 1.5);
            o.connect(g);
            g.connect(audioCtx.destination);
            o.start(now + (i * 0.1));
            o.stop(now + 1.5);
        });
    }
}

// --- GAME NAVIGATION ---

function openMode() {
    initAudio(); // Starts the mp3 loop on the first click
    playSFX('click');
    show("mode");
}

function show(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
}

function startGame(m) {
    playSFX('click');
    mode = m;
    currentPlayer = "red";
    board = Array(6).fill().map(() => Array(7).fill(""));
    drawBoard();
    updateTurn();
    show("game");
}

function drawBoard() {
    const b = document.getElementById("board");
    b.innerHTML = "";
    for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
            const d = document.createElement("div");
            d.className = "cell " + board[r][c];
            d.onclick = () => drop(c);
            b.appendChild(d);
        }
    }
}

function drop(col) {
    for (let r = 5; r >= 0; r--) {
        if (!board[r][col]) {
            board[r][col] = currentPlayer;
            playSFX('drop', { row: r });
            drawBoard();
            if (checkWin()) return endGame();
            switchTurn();
            if (mode === "ai" && currentPlayer === "yellow")
                setTimeout(aiMove, 600);
            return;
        }
    }
}

function aiMove() {
    for (let c = 0; c < 7; c++) if (canWin("yellow", c)) return drop(c);
    for (let c = 0; c < 7; c++) if (canWin("red", c)) return drop(c);
    let c;
    do { c = Math.floor(Math.random() * 7); } while (board[0][c]);
    drop(c);
}

function canWin(player, col) {
    for (let r = 5; r >= 0; r--) {
        if (!board[r][col]) {
            board[r][col] = player;
            let win = checkWin();
            board[r][col] = "";
            return win;
        }
    }
    return false;
}

function switchTurn() {
    currentPlayer = currentPlayer === "red" ? "yellow" : "red";
    updateTurn();
}

function updateTurn() {
    document.getElementById("turnText").innerText =
        currentPlayer === "red" ? "Your Turn" : "Opponent Turn";
}

function checkWin() {
    const d = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let r = 0; r < 6; r++)
        for (let c = 0; c < 7; c++)
            for (let [dr, dc] of d) {
                let win = true;
                for (let i = 0; i < 4; i++)
                    if (board[r + i * dr]?.[c + i * dc] !== currentPlayer) win = false;
                if (win) return true;
            }
}

function endGame() {
    document.getElementById("resultText").innerText =
        currentPlayer === "red" ? "🎉 YOU WIN" : "😞 YOU LOSE";
    if (currentPlayer === "red") {
        playSFX('win');
        confettiBlast();
    }
    show("result");
}

function retry() { playSFX('click'); startGame(mode); }
function goHome() { playSFX('click'); show("landing"); }
function quitGame() { playSFX('click'); show("mode"); }

// --- VISUAL EFFECTS ---

const canvas = document.getElementById("confetti");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

function confettiBlast() {
    let pieces = Array.from({ length: 150 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 6 + 4,
        dy: Math.random() * 3 + 2,
        color: `hsl(${Math.random() * 360}, 100%, 60%)`
    }));

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        pieces.forEach(p => {
            p.y += p.dy;
            ctx.beginPath();
            ctx.fillStyle = p.color;
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        });
        requestAnimationFrame(animate);
    }
    animate();
}

function setTheme(t) {
    document.body.className = t === "default" ? "" : t;
}