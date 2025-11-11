(function () {
    const preset = document.getElementById('preset');
    const customControls = document.getElementById('custom-controls');
    const wIn = document.getElementById('w');
    const hIn = document.getElementById('h');
    const mIn = document.getElementById('m');
    const restartBtn = document.getElementById('restart');
    const boardEl = document.getElementById('board');
    const minesLeftEl = document.getElementById('mines-left');
    const timerEl = document.getElementById('timer');
    const stateEl = document.getElementById('state');

    let W = 9, H = 9, MINES = 10;
    let grid = [];
    let started = false, timer = 0, timerId = null, cellsToOpen = 0;

    function setPreset(p) {
        if (p === 'easy') { W = 9; H = 9; MINES = 10 }
        else if (p === 'medium') { W = 16; H = 16; MINES = 40 }
        else if (p === 'hard') { W = 30; H = 16; MINES = 99 }
        updateCustomInputs();
    }

    function updateCustomInputs() { wIn.value = W; hIn.value = H; mIn.value = MINES }

    preset.addEventListener('change', () => {
        const val = preset.value; if (val === 'custom') { customControls.style.display = 'inline-block' } else { customControls.style.display = 'none'; setPreset(val) }
    });

    function createBoard() {
        grid = Array(H).fill(null).map(() => Array(W).fill(null))
        boardEl.innerHTML = '';
        boardEl.style.gridTemplateColumns = `repeat(${W},34px)`;
        boardEl.style.gridTemplateRows = `repeat(${H},34px)`;
        cellsToOpen = W * H - MINES;
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                grid[y][x] = { mine: false, open: false, flagged: false, near: 0, x, y, el: null };
                const btn = document.createElement('div');
                btn.className = 'cell'; btn.setAttribute('role', 'button'); btn.dataset.x = x; btn.dataset.y = y;
                attachCellEvents(btn);
                grid[y][x].el = btn;
                boardEl.appendChild(btn);
            }
        }
        minesLeftEl.textContent = `M: ${MINES}`;
        stateEl.textContent = 'Ожидание';
    }

    function placeMines(excludeX, excludeY) {
        let placed = 0;
        while (placed < MINES) {
            const x = Math.floor(Math.random() * W);
            const y = Math.floor(Math.random() * H);
            if (grid[y][x].mine) continue;
            if (typeof excludeX === 'number') {
                if (Math.abs(excludeX - x) <= 1 && Math.abs(excludeY - y) <= 1) continue;
            }
            grid[y][x].mine = true; placed++;
        }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            if (grid[y][x].mine) continue;
            let c = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const ny = y + dy, nx = x + dx; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                if (grid[ny][nx].mine) c++;
            }
            grid[y][x].near = c;
        }
    }

    function openCell(x, y) {
        const cell = grid[y][x];
        if (cell.open || cell.flagged) return;
        cell.open = true; cell.el.classList.add('open');
        if (cell.mine) { cell.el.classList.add('mine'); revealAllMines(x, y); lose(); return }
        cellsToOpen--;
        if (cell.near > 0) { cell.el.textContent = cell.near; cell.el.classList.add('number-' + cell.near) }
        else { // flood fill
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const ny = y + dy, nx = x + dx; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                if (!grid[ny][nx].open) openCell(nx, ny);
            }
        }
        if (cellsToOpen === 0) win();
    }

    function revealAllMines(triggerX, triggerY) {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const c = grid[y][x]; if (c.mine) { c.el.classList.add('open', 'mine'); c.el.textContent = '💣' }
        }
        if (typeof triggerX === 'number') {
            grid[triggerY][triggerX].el.textContent = '💥';
        }
    }

    function toggleFlag(x, y) {
        const cell = grid[y][x]; if (cell.open) return;
        cell.flagged = !cell.flagged;
        if (cell.flagged) { cell.el.classList.add('flag'); cell.el.textContent = '🚩' }
        else { cell.el.classList.remove('flag'); cell.el.textContent = '' }
        const flags = countFlags(); minesLeftEl.textContent = `M: ${MINES - flags}`;
    }

    function countFlags() { let c = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y][x].flagged) c++; return c }

    function attachCellEvents(el) {
        el.addEventListener('click', (ev) => {
            ev.preventDefault(); const x = +el.dataset.x, y = +el.dataset.y;
            if (!started) { startTimer(); placeMines(x, y); started = true; stateEl.textContent = 'В процессе' }
            openCell(x, y);
        });
        el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); const x = +el.dataset.x, y = +el.dataset.y; toggleFlag(x, y); });
        el.addEventListener('dblclick', (ev) => {
            const x = +el.dataset.x, y = +el.dataset.y; const c = grid[y][x]; if (!c.open || c.near === 0) return;
            let flags = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const ny = y + dy, nx = x + dx; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (grid[ny][nx].flagged) flags++;
            }
            if (flags === c.near) {
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const ny = y + dy, nx = x + dx; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (!grid[ny][nx].flagged) openCell(nx, ny);
                }
            }
        });

        let touchTimer = null;
        el.addEventListener('touchstart', (ev) => { ev.preventDefault(); const x = +el.dataset.x, y = +el.dataset.y; touchTimer = setTimeout(() => { toggleFlag(x, y); }, 500); });
        el.addEventListener('touchend', (ev) => { if (touchTimer) clearTimeout(touchTimer); });
    }

    function startTimer() { if (timerId) clearInterval(timerId); timer = 0; timerEl.textContent = '00:00'; timerId = setInterval(() => { timer++; timerEl.textContent = formatTime(timer); }, 1000) }
    function stopTimer() { if (timerId) clearInterval(timerId); timerId = null }
    function formatTime(s) { const m = Math.floor(s / 60); const sec = s % 60; return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0') }

    function lose() { stopTimer(); stateEl.textContent = 'Проигрыш'; started = false }
    function win() { stopTimer(); stateEl.textContent = 'Победа!'; started = false; markAllFlags(); }
    function markAllFlags() { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = grid[y][x]; if (c.mine && !c.flagged) { c.el.textContent = '🚩'; c.el.classList.add('flag') } } }

    restartBtn.addEventListener('click', () => {
        if (preset.value === 'custom') {
            W = parseInt(wIn.value, 10) || 9; H = parseInt(hIn.value, 10) || 9; MINES = parseInt(mIn.value, 10) || 10;
            if (MINES >= W * H) MINES = Math.max(1, W * H - 1);
        } else setPreset(preset.value);
        reset();
    });

    function reset() { 
        stopTimer(); 
        started = false; 
        timer = 0; 
        timerEl.textContent = '00:00'; 
        createBoard(); 
    }

    setPreset('easy')
    updateCustomInputs()
    createBoard();

})();