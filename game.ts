// TypeScript-версия игры «Змейка» с аккаунтами и онлайн-таблицей лидеров.
// Компилируется в game.js (см. tsconfig.json).

// ===================== ТИПЫ =====================
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type DifficultyKey = 'easy' | 'medium' | 'hard' | 'extreme';

interface DifficultyInfo {
    label: string;
    mult: number;
    baseSpeed: number;
}

interface Cell {
    x: number;
    y: number;
}

type AccountBests = Record<DifficultyKey, number>;

interface Account {
    id: string;
    name: string;
    bests: AccountBests;
    created: number | null;
}

interface AccountRecord {
    name: string;
    salt: string;
    hash: string;
    iter?: number;
    created?: number;
    bests?: Partial<AccountBests>;
}

interface AccountShard {
    accounts?: Record<string, AccountRecord | null>;
}

interface PendingRun {
    score: number;
    difficulty: DifficultyKey;
    failed?: boolean;
}

interface ScoreEntry {
    k: string;
    n: string;
    s: number;
    d?: number;
}

interface LeaderboardData {
    updated?: number;
    scores?: ScoreEntry[];
}

type TeamKey = 'red' | 'blue';

interface MpPlayer {
    id: string;
    name: string;
    team: TeamKey;
    score: number;
    alive: boolean;
    isHost: boolean;
}

interface MpRoundResult {
    round: number;
    winner: TeamKey | 'draw';
    red: number;
    blue: number;
    reason: string;
    players: { id: string; name: string; team: TeamKey; score: number; alive: boolean }[];
}

interface MpRoom {
    code: string;
    state: 'lobby' | 'playing' | 'roundOver';
    public: boolean;
    autoStart: boolean;
    hostId: string | null;
    round: number;
    roundWins: { red: number; blue: number; draw: number };
    startAt: number | null;
    nextAt: number | null;
    roundEndsAt: number | null;
    durationMs: number;
    tickMs: number;
    grid: number;
    teamScores: { red: number; blue: number };
    maxPlayers: number;
    maxTeam: number;
    players: MpPlayer[];
    lastResult: MpRoundResult | null;
}

interface MpSnake {
    id: string;
    team: TeamKey;
    name: string;
    dir: Direction;
    cells: Cell[];
    score: number;
}

interface MpPlayerTick {
    id: string;
    score: number;
    alive: boolean;
}

interface MpTick {
    tick: number;
    tickMs: number;
    grid: number;
    remaining: number;
    teamScores: { red: number; blue: number };
    roundWins: { red: number; blue: number; draw: number };
    snakes: MpSnake[];
    players: MpPlayerTick[];
    apples: Cell[];
}

interface MpPrevSnake {
    cells: Cell[];
    dir: Direction;
}

interface SnakePalette {
    top: string;
    mid: string;
    bottom: string;
    outline: string;
    highlight: string;
}

// Сенсорный интерфейс (джойстик) включается на телефонах и планшетах.
// ?touch=1 — принудительно показать джойстик на компьютере для проверки.
(function () {
    try {
        const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        const noHover = window.matchMedia && window.matchMedia('(hover: none)').matches;
        const touchPoints = (navigator.maxTouchPoints || 0) > 0;
        const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent || '');
        const forceTouch = /[?&]touch=1(?:&|$)/.test(location.search);
        if (coarse || (touchPoints && noHover) || mobileUa || forceTouch) {
            document.documentElement.classList.add('touch-ui');
        }
    } catch (err) { }
})();

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const scoreElement = document.getElementById('score') as HTMLElement;
const highScoreElement = document.getElementById('highScore') as HTMLElement;
const gameOverScreen = document.getElementById('gameOverScreen') as HTMLDivElement;
const finalScoreElement = document.getElementById('finalScore') as HTMLElement;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const soundBtn = document.getElementById('soundBtn') as HTMLButtonElement;
const startHint = document.getElementById('startHint') as HTMLElement;
const startHintTitle = document.getElementById('startHintTitle') as HTMLElement;
const accountBtn = document.getElementById('accountBtn') as HTMLButtonElement;
const gameOverNote = document.getElementById('gameOverNote') as HTMLElement;
const gameOverAuthBtn = document.getElementById('gameOverAuthBtn') as HTMLButtonElement;
const gameOverRetryBtn = document.getElementById('gameOverRetryBtn') as HTMLButtonElement;
const authForm = document.getElementById('authForm') as HTMLFormElement;
const authTitle = document.getElementById('authTitle') as HTMLElement;
const tabLogin = document.getElementById('tabLogin') as HTMLButtonElement;
const tabRegister = document.getElementById('tabRegister') as HTMLButtonElement;
const authName = document.getElementById('authName') as HTMLInputElement;
const authPassword = document.getElementById('authPassword') as HTMLInputElement;
const authConfirm = document.getElementById('authConfirm') as HTMLInputElement;
const authConfirmField = document.getElementById('authConfirmField') as HTMLElement;
const authMessage = document.getElementById('authMessage') as HTMLElement;
const authSubmit = document.getElementById('authSubmit') as HTMLButtonElement;
const authFootnote = document.getElementById('authFootnote') as HTMLElement;
const profileName = document.getElementById('profileName') as HTMLElement;
const profileJoined = document.getElementById('profileJoined') as HTMLElement;
const profileStats = document.getElementById('profileStats') as HTMLElement;
const settingsName = document.getElementById('settingsName') as HTMLInputElement;
const settingsCurrentPassword = document.getElementById('settingsCurrentPassword') as HTMLInputElement;
const settingsNewPassword = document.getElementById('settingsNewPassword') as HTMLInputElement;
const settingsConfirmPassword = document.getElementById('settingsConfirmPassword') as HTMLInputElement;
const settingsMessage = document.getElementById('settingsMessage') as HTMLElement;
const settingsNameBtn = document.getElementById('settingsNameBtn') as HTMLButtonElement;
const settingsPasswordBtn = document.getElementById('settingsPasswordBtn') as HTMLButtonElement;
const lbList = document.getElementById('lbList') as HTMLElement;
const lbStatus = document.getElementById('lbStatus') as HTMLElement;
const lbJsonLink = document.getElementById('lbJsonLink') as HTMLAnchorElement;
const joystick = document.getElementById('joystick') as HTMLElement;
const joystickKnob = document.getElementById('joystickKnob') as HTMLElement;
const difficultyBar = document.getElementById('difficultyBar') as HTMLElement;
const multiplayerBtn = document.getElementById('multiplayerBtn') as HTMLButtonElement;
const mpHud = document.getElementById('mpHud') as HTMLElement;
const mpRedScore = document.getElementById('mpRedScore') as HTMLElement;
const mpBlueScore = document.getElementById('mpBlueScore') as HTMLElement;
const mpTimer = document.getElementById('mpTimer') as HTMLElement;
const mpRoundLabel = document.getElementById('mpRoundLabel') as HTMLElement;
const mpOverlay = document.getElementById('mpOverlay') as HTMLElement;
const mpOverlayTitle = document.getElementById('mpOverlayTitle') as HTMLElement;
const mpOverlayScore = document.getElementById('mpOverlayScore') as HTMLElement;
const mpOverlayRed = document.getElementById('mpOverlayRed') as HTMLElement;
const mpOverlayBlue = document.getElementById('mpOverlayBlue') as HTMLElement;
const mpOverlayText = document.getElementById('mpOverlayText') as HTMLElement;
const mpEntryView = document.getElementById('mpEntryView') as HTMLElement;
const mpRoomView = document.getElementById('mpRoomView') as HTMLElement;
const mpTeamPick = document.getElementById('mpTeamPick') as HTMLElement;
const mpMessage = document.getElementById('mpMessage') as HTMLElement;
const mpRoomMessage = document.getElementById('mpRoomMessage') as HTMLElement;
const mpRoomCode = document.getElementById('mpRoomCode') as HTMLInputElement;
const mpQuickBtn = document.getElementById('mpQuickBtn') as HTMLButtonElement;
const mpJoinBtn = document.getElementById('mpJoinBtn') as HTMLButtonElement;
const mpCreateBtn = document.getElementById('mpCreateBtn') as HTMLButtonElement;
const mpRoomCodeLabel = document.getElementById('mpRoomCodeLabel') as HTMLElement;
const mpRoomState = document.getElementById('mpRoomState') as HTMLElement;
const mpRedWins = document.getElementById('mpRedWins') as HTMLElement;
const mpBlueWins = document.getElementById('mpBlueWins') as HTMLElement;
const mpRedPlayers = document.getElementById('mpRedPlayers') as HTMLElement;
const mpBluePlayers = document.getElementById('mpBluePlayers') as HTMLElement;
const mpStartBtn = document.getElementById('mpStartBtn') as HTMLButtonElement;
const mpSwitchBtn = document.getElementById('mpSwitchBtn') as HTMLButtonElement;
const mpRoomHint = document.getElementById('mpRoomHint') as HTMLElement;
const isTouchUi: boolean = document.documentElement.classList.contains('touch-ui');

// Простые звуковые эффекты (WebAudio)
let soundOn = true;
let audioCtx: AudioContext | null = null;

function playTone(freq: number, dur = 0.09, type: OscillatorType = 'triangle', vol = 0.08) {
    if (!soundOn) return;
    try {
        audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
    } catch (err) {
        // звук недоступен — игнорируем
    }
}

function toggleSound() {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '🔊' : '🔇';
    soundBtn.title = soundOn ? 'Звук включён' : 'Звук выключен';
}

const gridSize: number = 60;
const tileCount: number = canvas.width / gridSize;
// Размер клетки для текущего режима отрисовки (в командном режиме поле больше).
let renderCell: number = gridSize;

let score: number = 0;
let gameLoop: number | null = null;
let isGameOver = false;
let isPaused = false;
let isWaitingForStart = false;

// Уровни сложности: множитель скорости относительно текущего (лёгкого) уровня
const DIFFICULTIES: Record<DifficultyKey, DifficultyInfo> = {
    easy:    { label: 'Лёгкий',     mult: 1,  baseSpeed: 300 },
    medium:  { label: 'Нормальный', mult: 2,  baseSpeed: 150 },
    hard:    { label: 'Сложный',    mult: 5,  baseSpeed: 60 },
    extreme: { label: 'Экстрим',    mult: 10, baseSpeed: 30 }
};
let difficulty: DifficultyKey = (localStorage.getItem('snakeDifficulty') as DifficultyKey) || 'easy';
if (!DIFFICULTIES[difficulty]) difficulty = 'easy';
let speed: number = DIFFICULTIES[difficulty].baseSpeed;

// Отдельный рекорд для каждой сложности
const HIGH_SCORES_KEY = 'snakeHighScores';

function loadHighScores(): AccountBests {
    const scores: AccountBests = { easy: 0, medium: 0, hard: 0, extreme: 0 };
    for (const key of Object.keys(DIFFICULTIES) as DifficultyKey[]) scores[key] = 0;

    try {
        const stored = JSON.parse(localStorage.getItem(HIGH_SCORES_KEY) || '{}') as Record<string, unknown>;
        for (const key of Object.keys(DIFFICULTIES) as DifficultyKey[]) {
            const val = parseInt(String(stored[key]), 10);
            if (Number.isFinite(val) && val > 0) scores[key] = val;
        }
    } catch (err) { /* повреждённые данные игнорируем */ }

    // Перенос старого общего рекорда в лёгкий уровень
    try {
        const legacy = parseInt(localStorage.getItem('snakeHighScore'), 10);
        if (Number.isFinite(legacy) && legacy > scores.easy) {
            scores.easy = legacy;
            localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
        }
        if (Number.isFinite(legacy)) localStorage.removeItem('snakeHighScore');
    } catch (err) { }

    return scores;
}

const highScores: AccountBests = loadHighScores();
let highScore: number = highScores[difficulty] || 0;

function saveHighScores() {
    try {
        localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(highScores));
    } catch (err) { }
}

// ===================== ОНЛАЙН: АККАУНТЫ И ТАБЛИЦА ЛИДЕРОВ =====================
// Рекорды и аккаунты хранятся в MantleDB — облачном JSON-хранилище без своего сервера.
// Игра статическая, поэтому ключ записи namespace находится в коде страницы:
// он защищает от случайной перезаписи, но не от намеренной подмены данных.
const API_ROOT = 'https://mantledb.sh/v2';
const ONLINE_NAMESPACE = 'snake-arena-mattrofiv';
const API_BASE = `${API_ROOT}/${ONLINE_NAMESPACE}`;
const MANTLE_KEY = 'f104f3ad8f3a8de2ae280fb1e8b164a7bf7d546efb70d8c4ee666753bf83c6ec';
const SESSION_KEY = 'snakeAccountSession';
const PBKDF2_ITERATIONS = 120000;
const LB_MAX = 50;
const USERNAME_RE = /^[\p{L}\p{N} _-]+$/u;

let currentAccount: Account | null = null;
let pendingRun: PendingRun | null = null; // результат, ещё не отправленный в аккаунт
let submittingRun = false;
let activeModal: string | null = null;
let pausedByModal = false;
let toastTimer: number | null = null;
let authMode: 'login' | 'register' = 'login';
let authBusy = false;
let settingsBusy = false;
let lbDifficulty: DifficultyKey = 'easy';
let lbRequestSeq = 0;
let resetJoystickFn: (() => void) | null = null;
const publicEntries = new Set<string>();
const leaderboardCache: Partial<Record<DifficultyKey, ScoreEntry[]>> = {};
const textEncoder = new TextEncoder();

// ===================== КОМАНДНЫЙ ОНЛАЙН-РЕЖИМ =====================
const MP_WS_URL = 'wss://snake-multiplayer.mattrofivsnake.workers.dev/ws';
let mpSocket: WebSocket | null = null;
let mpConnecting = false;
let mpRoom: MpRoom | null = null;
let mpState: MpTick | null = null;
let mpYouId = '';
let mpTeamChoice: 'auto' | TeamKey = 'auto';
let mpClockOffset = 0;
let mpPrevSnakes = new Map<string, MpPrevSnake>();
let mpTickMs = 140;
let mpGrid = 40;
let mpLastTickAt = 0;
let mpRoomSignature = '';

function escapeHtml(value: unknown): string {
    const map: Record<string, string> = {
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    };
    return String(value).replace(/[&<>"']/g, ch => map[ch]);
}

function emptyBests(): AccountBests {
    const result: AccountBests = { easy: 0, medium: 0, hard: 0, extreme: 0 };
    for (const key of Object.keys(DIFFICULTIES) as DifficultyKey[]) result[key] = 0;
    return result;
}

function normalizeBests(source: unknown): AccountBests {
    const result = emptyBests();
    if (source && typeof source === 'object') {
        const data = source as Record<string, unknown>;
        for (const key of Object.keys(result) as DifficultyKey[]) {
            const value = parseInt(String(data[key]), 10);
            if (Number.isFinite(value) && value > 0) result[key] = value;
        }
    }
    return result;
}

function bytesToBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

function bufferToHex(buffer: ArrayBuffer): string {
    return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(text));
    return bufferToHex(digest);
}

async function derivePasswordHash(password: string, saltBytes: Uint8Array, iterations: number): Promise<string> {
    const material = await crypto.subtle.importKey(
        'raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: saltBytes as unknown as BufferSource, iterations, hash: 'SHA-256' },
        material, 256
    );
    return bytesToBase64(new Uint8Array(bits));
}

function normalizeDisplayName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').normalize('NFC');
}

function normalizeUsername(name: string): string {
    return normalizeDisplayName(name).normalize('NFKC').toLocaleLowerCase('ru');
}

function friendlyHttpError(status: number): string {
    if (status === 429) return 'Слишком много запросов. Попробуйте через минуту.';
    if (status === 403 || status === 413) return 'Достигнут лимит хранилища. Попробуйте позже.';
    if (status === 401) return 'Сервер временно отклонил запрос. Обновите страницу.';
    if (status >= 500) return 'Сервер временно недоступен. Попробуйте ещё раз.';
    return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
}

type FetchError = Error & { status?: number; retryable?: boolean };

async function mantleFetch(method: string, url: string, body?: unknown): Promise<any> {
    // GET можно безопасно повторить один раз при сбое сети или ответе 5xx.
    // Запросы на запись не повторяем автоматически, чтобы не задвоить данные.
    const attempts = method === 'GET' ? 2 : 1;
    let lastError: any = null;
    for (let attempt = 0; attempt < attempts; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
            const headers: Record<string, string> = { 'X-Mantle-Key': MANTLE_KEY };
            const options: RequestInit = { method, headers, signal: controller.signal, cache: 'no-store' };
            if (body !== undefined) {
                headers['Content-Type'] = 'application/json';
                options.body = JSON.stringify(body);
            }
            const response = await fetch(url, options);
            if (response.status === 404) return null;
            let data: any = null;
            try { data = await response.json(); } catch (err) { /* ответ не JSON */ }
            if (!response.ok) {
                const error = new Error(friendlyHttpError(response.status)) as FetchError;
                error.status = response.status;
                error.retryable = response.status >= 500;
                throw error;
            }
            if (data === null) {
                const error = new Error('Сервер вернул пустой ответ. Попробуйте ещё раз.') as FetchError;
                error.retryable = true;
                throw error;
            }
            return data;
        } catch (err: any) {
            let error: any = err;
            if (err && err.name === 'AbortError') {
                error = new Error('Сервер не отвечает. Попробуйте ещё раз.');
                error.retryable = true;
            } else if (err instanceof TypeError) {
                error = new Error('Нет соединения с сервером. Проверьте интернет.');
                error.retryable = true;
            }
            lastError = error;
            const canRetry = attempt + 1 < attempts && error.retryable !== false;
            if (!canRetry) throw error;
            await new Promise(resolve => setTimeout(resolve, 450));
        } finally {
            clearTimeout(timer);
        }
    }
    throw lastError || new Error('Не удалось выполнить запрос. Попробуйте ещё раз.');
}

function apiGet(path: string): Promise<any> {
    return mantleFetch('GET', `${API_BASE}/${path}?_=${Date.now()}`);
}

function apiPost(path: string, data: unknown): Promise<any> {
    return mantleFetch('POST', `${API_BASE}/${path}`, data);
}

async function patchAccount(id: string, fields: Record<string, unknown> | null): Promise<any> {
    return mantleFetch('PATCH', `${API_BASE}/${accountShardPath(id)}`, {
        accounts: { [id]: fields }
    });
}

// Аккаунты лежат в 16 корзинах u/0…u/f (по первому символу SHA-256 от имени).
// Так мы не упираемся в лимит 100 записей namespace: одна корзина хранит много аккаунтов.
// PATCH рекурсивно сливает поля, поэтому новый аккаунт или рекорд не затирает соседей.
function accountShardPath(id: string): string {
    return `u/${id.slice(0, 1)}`;
}

async function readAccount(id: string): Promise<AccountRecord | null> {
    const shard = await apiGet(accountShardPath(id)) as AccountShard | null;
    if (!shard || !shard.accounts || typeof shard.accounts !== 'object') return null;
    const record = shard.accounts[id];
    return record && typeof record === 'object' ? record : null;
}

async function ensurePublicEntry(path: string): Promise<void> {
    if (publicEntries.has(path)) return;
    try {
        await mantleFetch('PUT', `${API_ROOT}/visibility/${ONLINE_NAMESPACE}/${path}`, { public_read: true });
        publicEntries.add(path);
    } catch (err) {
        // не критично: таблица всё равно читается с ключом
    }
}

function validScoreEntry(entry: unknown): entry is ScoreEntry {
    if (!entry || typeof entry !== 'object') return false;
    const e = entry as Record<string, unknown>;
    return typeof e.k === 'string' && typeof e.n === 'string'
        && typeof e.s === 'number' && Number.isFinite(e.s) && e.s > 0;
}

// ---------- Уведомления ----------
function showToast(message, duration = 2800) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
}

// ---------- Доступ к игре только с аккаунтом ----------
function updateStartHint() {
    const guest = !currentAccount;
    document.documentElement.classList.toggle('guest', guest);
    if (startHintTitle) {
        startHintTitle.textContent = guest ? 'Сначала аккаунт' : 'Управляйте змейкой';
    }
}

function requireAccount(mode = 'register') {
    if (currentAccount) return true;
    openAuthModal(mode);
    setAuthMessage('Чтобы играть, войдите или зарегистрируйтесь.', '');
    return false;
}

// ---------- Модальные окна ----------
function isGameRunning() {
    return !isPaused && !isGameOver && !isWaitingForStart && gameLoop !== null;
}

function showModal(id) {
    if (!activeModal && isGameRunning()) {
        togglePause();
        pausedByModal = true;
    }
    if (resetJoystickFn) resetJoystickFn();
    document.querySelectorAll('.modal-backdrop').forEach(el => {
        const isOpen = el.id === id;
        el.classList.toggle('open', isOpen);
        el.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    });
    activeModal = id;
}

function closeModals() {
    if (!activeModal) return;
    document.querySelectorAll('.modal-backdrop').forEach(el => {
        el.classList.remove('open');
        el.setAttribute('aria-hidden', 'true');
    });
    activeModal = null;
    if (pausedByModal && isPaused && !isGameOver && !isWaitingForStart && !gameLoop) {
        togglePause();
    }
    pausedByModal = false;
}

// ---------- Рекорд в шапке ----------
function currentAccountBest(diff: DifficultyKey = difficulty): number {
    return currentAccount ? (currentAccount.bests?.[diff] || 0) : 0;
}

function refreshRecordDisplay() {
    highScore = Math.max(highScores[difficulty] || 0, currentAccountBest(difficulty));
    highScoreElement.textContent = String(highScore);
    const recordBox = highScoreElement.closest('.record') as HTMLElement | null;
    if (recordBox) {
        recordBox.title = `Рекорд для сложности «${DIFFICULTIES[difficulty].label}»`
            + (currentAccount ? ` · аккаунт «${currentAccount.name}»` : '');
    }
}

// ---------- Сессия ----------
function saveSessionCache() {
    if (!currentAccount) return;
    try {
        localStorage.setItem(SESSION_KEY, JSON.stringify({
            id: currentAccount.id,
            name: currentAccount.name,
            bests: currentAccount.bests,
            created: currentAccount.created || null
        }));
    } catch (err) { }
}

function clearSessionCache() {
    try { localStorage.removeItem(SESSION_KEY); } catch (err) { }
}

function updateAccountButton() {
    if (!accountBtn) return;
    if (currentAccount) {
        accountBtn.innerHTML = `👤 <span class="pill-label">${escapeHtml(currentAccount.name)}</span>`;
        accountBtn.classList.add('logged-in');
        accountBtn.title = 'Профиль игрока';
    } else {
        accountBtn.innerHTML = '👤 <span class="pill-label">Войти</span>';
        accountBtn.classList.remove('logged-in');
        accountBtn.title = 'Вход и регистрация';
    }
}

function applyAccount(account) {
    currentAccount = account;
    updateAccountButton();
    updateStartHint();
    refreshRecordDisplay();
    if (activeModal === 'profileModal') {
        if (currentAccount) renderProfile(); else closeModals();
    }
}

async function restoreSession() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (err) { cached = null; }
    if (!cached || typeof cached.id !== 'string' || !/^[0-9a-f]{64}$/.test(cached.id) || typeof cached.name !== 'string') {
        clearSessionCache();
        return;
    }
    applyAccount({
        id: cached.id,
        name: cached.name,
        bests: normalizeBests(cached.bests),
        created: cached.created || null
    });
    try {
        const record = await readAccount(cached.id);
        if (!currentAccount || currentAccount.id !== cached.id) return;
        if (!record) {
            applyAccount(null);
            clearSessionCache();
            showToast('Сессия устарела — войдите заново');
            return;
        }
        applyAccount({
            id: cached.id,
            name: record.name,
            bests: normalizeBests(record.bests),
            created: record.created || cached.created || null
        });
        saveSessionCache();
    } catch (err) {
        // нет сети — остаёмся в аккаунте с кэшированными данными
    }
}

function finishLogin(id: string, record: AccountRecord, toastMessage?: string) {
    const account = {
        id,
        name: record.name || '',
        bests: normalizeBests(record.bests),
        created: record.created || null
    };
    applyAccount(account);
    saveSessionCache();
    if (authForm) authForm.reset();
    closeModals();
    showToast(toastMessage || `Вы вошли как ${account.name}`);
    // Если вход случился на экране «Игра окончена» — обновляем подпись
    // (отправит набранный результат, если он ещё ждёт отправки).
    if (isGameOver) handleGameOverOnline();
    else startGame(true);
}

function logout() {
    const wasName = currentAccount ? currentAccount.name : '';
    applyAccount(null);
    clearSessionCache();
    pendingRun = null;
    closeModals();
    startGame(true);
    showToast(wasName ? `Вы вышли из аккаунта «${wasName}»` : 'Вы вышли из аккаунта');
}

// ---------- Вход и регистрация ----------
function setAuthMessage(text, type = '') {
    if (!authMessage) return;
    authMessage.textContent = text || '';
    authMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function setAuthBusy(busy) {
    authBusy = busy;
    if (!authSubmit) return;
    authSubmit.disabled = busy;
    authSubmit.textContent = busy
        ? (authMode === 'register' ? 'Создаём аккаунт…' : 'Входим…')
        : (authMode === 'register' ? 'Зарегистрироваться' : 'Войти');
}

function setAuthMode(mode) {
    authMode = mode === 'register' ? 'register' : 'login';
    tabLogin.classList.toggle('active', authMode === 'login');
    tabRegister.classList.toggle('active', authMode === 'register');
    authConfirmField.style.display = authMode === 'register' ? '' : 'none';
    authConfirm.required = authMode === 'register';
    authPassword.autocomplete = authMode === 'register' ? 'new-password' : 'current-password';
    authTitle.textContent = authMode === 'register' ? 'Регистрация' : 'Вход в аккаунт';
    authSubmit.textContent = authMode === 'register' ? 'Зарегистрироваться' : 'Войти';
    authFootnote.textContent = authMode === 'register'
        ? 'Аккаунт нужен, чтобы личные рекорды и место в таблице лидеров сохранялись онлайн. Пароль хранится только в виде хеша.'
        : 'Войдите, чтобы ваши рекорды попадали в онлайн-таблицу лидеров.';
    if (!authBusy) setAuthMessage('');
}

function openAuthModal(mode = 'login') {
    if (currentAccount) { openProfile(); return; }
    setAuthMode(mode);
    setAuthMessage('');
    showModal('authModal');
    requestAnimationFrame(() => {
        if (activeModal === 'authModal' && authName) authName.focus();
    });
}

function handleAuthKeydown(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        submitAuth(event);
    }
}

async function submitAuth(event) {
    event.preventDefault();
    if (authBusy) return;

    const nameValue = normalizeDisplayName(authName.value || '');
    const password = authPassword.value || '';

    if (nameValue.length < 2 || nameValue.length > 20 || !USERNAME_RE.test(nameValue)) {
        setAuthMessage('Имя: от 2 до 20 символов — буквы, цифры, пробел, _ или -', 'error');
        return;
    }
    if (password.length < 4 || password.length > 100) {
        setAuthMessage('Пароль должен быть от 4 до 100 символов', 'error');
        return;
    }
    if (authMode === 'register' && password !== authConfirm.value) {
        setAuthMessage('Пароли не совпадают', 'error');
        return;
    }

    setAuthMessage('');
    setAuthBusy(true);

    try {
        if (!window.crypto || !crypto.subtle) {
            throw new Error('Браузер не поддерживает шифрование для входа');
        }
        const id = await sha256Hex(normalizeUsername(nameValue));

        if (authMode === 'register') {
            const existing = await readAccount(id);
            if (existing) {
                setAuthMessage('Это имя уже занято. Попробуйте другое или войдите.', 'error');
                return;
            }
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const hash = await derivePasswordHash(password, salt, PBKDF2_ITERATIONS);
            const record = {
                name: nameValue,
                salt: bytesToBase64(salt),
                hash,
                iter: PBKDF2_ITERATIONS,
                created: Date.now(),
                bests: emptyBests()
            };
            const saved = await patchAccount(id, record);
            if (!saved || saved.success === false) throw new Error('Не удалось создать аккаунт');
            // Проверяем, что имя действительно наше: при одновременной регистрации
            // второй запрос не должен «забрать» уже занятое имя.
            const check = await readAccount(id);
            if (!check || check.hash !== record.hash) {
                setAuthMessage('Это имя уже занято. Попробуйте другое или войдите.', 'error');
                return;
            }
            finishLogin(id, record, `Аккаунт «${nameValue}» создан! Вы вошли.`);
        } else {
            const record = await readAccount(id);
            if (!record || !record.salt || !record.hash) {
                setAuthMessage('Аккаунт не найден. Проверьте имя или зарегистрируйтесь.', 'error');
                return;
            }
            const hash = await derivePasswordHash(
                password, base64ToBytes(record.salt), parseInt(String(record.iter), 10) || PBKDF2_ITERATIONS
            );
            if (hash !== record.hash) {
                setAuthMessage('Неверный пароль.', 'error');
                return;
            }
            finishLogin(id, record);
        }
    } catch (err) {
        setAuthMessage(err && err.message ? err.message : 'Не удалось выполнить запрос', 'error');
    } finally {
        setAuthBusy(false);
    }
}

// ---------- Профиль ----------
function onAccountClick() {
    if (currentAccount) openProfile(); else openAuthModal('login');
}

function openProfile() {
    if (!currentAccount) { openAuthModal('login'); return; }
    renderProfile();
    showModal('profileModal');
    syncAccountFromServer();
}

function renderProfile() {
    if (!currentAccount) return;
    profileName.textContent = currentAccount.name;
    profileJoined.textContent = currentAccount.created
        ? 'Аккаунт создан ' + new Date(currentAccount.created).toLocaleDateString('ru-RU')
        : '';
    profileStats.innerHTML = Object.keys(DIFFICULTIES).map(key => `
        <div class="profile-stat">
            <span class="profile-stat-label">${DIFFICULTIES[key].label} <small>×${DIFFICULTIES[key].mult}</small></span>
            <span class="profile-stat-value">${currentAccount.bests?.[key] || 0}</span>
        </div>
    `).join('');
}

async function syncAccountFromServer() {
    if (!currentAccount) return;
    const accId = currentAccount.id;
    try {
        const record = await readAccount(accId);
        if (!currentAccount || currentAccount.id !== accId) return;
        if (!record) {
            applyAccount(null);
            clearSessionCache();
            closeModals();
            startGame(true);
            showToast('Аккаунт не найден — войдите заново');
            return;
        }
        applyAccount({
            id: accId,
            name: record.name,
            bests: normalizeBests(record.bests),
            created: record.created || currentAccount.created || null
        });
        saveSessionCache();
    } catch (err) {
        // нет сети — показываем кэшированные данные
    }
}

// ---------- Настройки аккаунта ----------
function setSettingsMessage(text, type = '') {
    if (!settingsMessage) return;
    settingsMessage.textContent = text || '';
    settingsMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function setSettingsBusy(busy) {
    settingsBusy = busy;
    if (settingsNameBtn) {
        settingsNameBtn.disabled = busy;
        settingsNameBtn.textContent = busy ? 'Сохраняем…' : 'Сохранить имя';
    }
    if (settingsPasswordBtn) {
        settingsPasswordBtn.disabled = busy;
        settingsPasswordBtn.textContent = busy ? 'Сохраняем…' : 'Сменить пароль';
    }
}

async function passwordMatches(record, password) {
    if (!record || !record.salt || !record.hash) return false;
    const hash = await derivePasswordHash(
        password,
        base64ToBytes(record.salt),
        parseInt(record.iter, 10) || PBKDF2_ITERATIONS
    );
    return hash === record.hash;
}

function openSettings() {
    if (!currentAccount) { openAuthModal('login'); return; }
    if (settingsName) settingsName.value = currentAccount.name;
    if (settingsCurrentPassword) settingsCurrentPassword.value = '';
    if (settingsNewPassword) settingsNewPassword.value = '';
    if (settingsConfirmPassword) settingsConfirmPassword.value = '';
    setSettingsMessage('');
    setSettingsBusy(false);
    showModal('settingsModal');
    requestAnimationFrame(() => {
        if (activeModal === 'settingsModal' && settingsName) settingsName.focus();
    });
}

async function renameLeaderboardEntries(oldId, newId, newName) {
    let updatedBoards = 0;
    for (const diff of Object.keys(DIFFICULTIES)) {
        try {
            const board = await apiGet(`lb/${diff}`);
            const scores = board && Array.isArray(board.scores)
                ? board.scores.filter(validScoreEntry)
                : [];
            let changed = false;
            const seen = new Set();
            const updated = [];
            for (const entry of scores) {
                let next = entry;
                if (entry.k === oldId) {
                    next = { ...entry, k: newId, n: newName };
                    changed = true;
                }
                if (!seen.has(next.k)) {
                    seen.add(next.k);
                    updated.push(next);
                }
            }
            if (!changed) continue;
            updated.sort((a, b) => b.s - a.s || (a.d || 0) - (b.d || 0));
            const top = updated.slice(0, LB_MAX);
            await apiPost(`lb/${diff}`, { updated: Date.now(), scores: top });
            leaderboardCache[diff] = top;
            await ensurePublicEntry(`lb/${diff}`);
            updatedBoards++;
        } catch (err) {
            // Имя уже изменено; таблицу лидеров можно обновить позже.
        }
    }
    return updatedBoards;
}

async function saveUsername() {
    if (settingsBusy) return;
    if (!currentAccount) { closeModals(); openAuthModal('login'); return; }

    const newName = normalizeDisplayName(settingsName ? settingsName.value || '' : '');
    const currentPassword = settingsCurrentPassword ? settingsCurrentPassword.value || '' : '';

    if (newName.length < 2 || newName.length > 20 || !USERNAME_RE.test(newName)) {
        setSettingsMessage('Имя: от 2 до 20 символов — буквы, цифры, пробел, _ или -', 'error');
        return;
    }
    if (newName === currentAccount.name) {
        setSettingsMessage('Это имя уже установлено.', '');
        return;
    }
    if (!currentPassword) {
        setSettingsMessage('Введите текущий пароль.', 'error');
        return;
    }

    setSettingsBusy(true);
    setSettingsMessage('');

    const oldId = currentAccount.id;
    try {
        if (!window.crypto || !crypto.subtle) {
            throw new Error('Браузер не поддерживает шифрование');
        }
        const record = await readAccount(oldId);
        if (!record) throw new Error('Аккаунт не найден — войдите заново.');
        if (!(await passwordMatches(record, currentPassword))) {
            setSettingsMessage('Неверный текущий пароль.', 'error');
            return;
        }

        const newId = await sha256Hex(normalizeUsername(newName));
        if (newId !== oldId) {
            const existing = await readAccount(newId);
            if (existing) {
                setSettingsMessage('Это имя уже занято. Попробуйте другое.', 'error');
                return;
            }
        }

        const bests = normalizeBests(record.bests);
        const updatedRecord = {
            name: newName,
            salt: record.salt,
            hash: record.hash,
            iter: parseInt(String(record.iter), 10) || PBKDF2_ITERATIONS,
            created: record.created || Date.now(),
            bests
        };

        if (newId === oldId) {
            await patchAccount(oldId, { name: newName });
        } else {
            await patchAccount(newId, updatedRecord);
            const check = await readAccount(newId);
            if (!check || check.hash !== record.hash) {
                setSettingsMessage('Это имя уже занято. Попробуйте другое.', 'error');
                return;
            }
            try {
                await patchAccount(oldId, null);
            } catch (deleteErr) {
                // Откатываем новый аккаунт, чтобы не оставить дубль.
                try { await patchAccount(newId, null); } catch (rollbackErr) { }
                throw new Error('Не удалось завершить смену имени. Попробуйте ещё раз.');
            }
        }

        applyAccount({
            id: newId,
            name: newName,
            bests,
            created: updatedRecord.created
        });
        saveSessionCache();
        if (settingsName) settingsName.value = newName;
        if (settingsCurrentPassword) settingsCurrentPassword.value = '';

        const boards = await renameLeaderboardEntries(oldId, newId, newName);
        setSettingsMessage(
            boards > 0 ? 'Имя изменено, таблица лидеров обновлена.' : 'Имя изменено.',
            'ok'
        );
        showToast(`Имя изменено на «${newName}»`);
        if (isGameOver) handleGameOverOnline();
    } catch (err) {
        setSettingsMessage(err && err.message ? err.message : 'Не удалось изменить имя.', 'error');
    } finally {
        setSettingsBusy(false);
    }
}

async function savePassword() {
    if (settingsBusy) return;
    if (!currentAccount) { closeModals(); openAuthModal('login'); return; }

    const currentPassword = settingsCurrentPassword ? settingsCurrentPassword.value || '' : '';
    const newPassword = settingsNewPassword ? settingsNewPassword.value || '' : '';
    const confirmPassword = settingsConfirmPassword ? settingsConfirmPassword.value || '' : '';

    if (!currentPassword) {
        setSettingsMessage('Введите текущий пароль.', 'error');
        return;
    }
    if (newPassword.length < 4 || newPassword.length > 100) {
        setSettingsMessage('Новый пароль должен быть от 4 до 100 символов', 'error');
        return;
    }
    if (newPassword !== confirmPassword) {
        setSettingsMessage('Новые пароли не совпадают', 'error');
        return;
    }

    setSettingsBusy(true);
    setSettingsMessage('');

    try {
        if (!window.crypto || !crypto.subtle) {
            throw new Error('Браузер не поддерживает шифрование');
        }
        const record = await readAccount(currentAccount.id);
        if (!record) throw new Error('Аккаунт не найден — войдите заново.');
        if (!(await passwordMatches(record, currentPassword))) {
            setSettingsMessage('Неверный текущий пароль.', 'error');
            return;
        }

        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hash = await derivePasswordHash(newPassword, salt, PBKDF2_ITERATIONS);
        await patchAccount(currentAccount.id, {
            salt: bytesToBase64(salt),
            hash,
            iter: PBKDF2_ITERATIONS
        });
        const check = await readAccount(currentAccount.id);
        if (!check || check.hash !== hash) {
            throw new Error('Не удалось сохранить пароль. Попробуйте ещё раз.');
        }

        if (settingsCurrentPassword) settingsCurrentPassword.value = '';
        if (settingsNewPassword) settingsNewPassword.value = '';
        if (settingsConfirmPassword) settingsConfirmPassword.value = '';
        setSettingsMessage('Пароль изменён.', 'ok');
        showToast('Пароль изменён');
    } catch (err) {
        setSettingsMessage(err && err.message ? err.message : 'Не удалось изменить пароль.', 'error');
    } finally {
        setSettingsBusy(false);
    }
}

// ---------- Таблица лидеров ----------
function openLeaderboard(diff?: string) {
    const key: DifficultyKey = (typeof diff === 'string' && diff in DIFFICULTIES) ? diff as DifficultyKey : difficulty;
    showModal('leaderboardModal');
    loadLeaderboard(key);
}

function selectLeaderboard(diff: string) {
    if (!(diff in DIFFICULTIES)) return;
    loadLeaderboard(diff as DifficultyKey);
}

function refreshLeaderboard() {
    loadLeaderboard(lbDifficulty);
}

function updateLbTabs() {
    document.querySelectorAll<HTMLElement>('.lb-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.diff === lbDifficulty);
    });
}

async function loadLeaderboard(diff: DifficultyKey) {
    const seq = ++lbRequestSeq;
    lbDifficulty = diff;
    updateLbTabs();
    lbList.innerHTML = '<div class="lb-empty">Загружаем рекорды…</div>';
    lbStatus.textContent = '';
    try {
        const data = await apiGet(`lb/${diff}`);
        if (seq !== lbRequestSeq) return;
        const scores: ScoreEntry[] = data && Array.isArray(data.scores) ? data.scores : [];
        leaderboardCache[diff] = scores;
        renderLeaderboard(diff, scores);
    } catch (err: any) {
        if (seq !== lbRequestSeq) return;
        if (leaderboardCache[diff]) {
            renderLeaderboard(diff, leaderboardCache[diff]!);
            lbStatus.textContent = 'Не удалось обновить — показаны последние загруженные данные';
        } else {
            lbList.innerHTML = `<div class="lb-empty">Не удалось загрузить таблицу лидеров.<br><small>${escapeHtml(err && err.message ? err.message : 'Ошибка сети')}</small></div>`;
            lbStatus.textContent = '';
        }
    }
}

function renderLeaderboard(diff: DifficultyKey, scores: ScoreEntry[]) {
    lbDifficulty = diff;
    updateLbTabs();
    const clean = (Array.isArray(scores) ? scores : [])
        .filter(validScoreEntry)
        .sort((a, b) => b.s - a.s || (a.d || 0) - (b.d || 0))
        .slice(0, LB_MAX);

    if (!clean.length) {
        lbList.innerHTML = '<div class="lb-empty">Пока рекордов нет.<br>Сыграйте и станьте первым! 🐍</div>';
    } else {
        lbList.innerHTML = clean.map((entry, index) => {
            const rank = index + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank);
            const isMe = currentAccount && entry.k === currentAccount.id;
            const date = entry.d
                ? new Date(entry.d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
                : '';
            return `<div class="lb-row${isMe ? ' me' : ''}">
                <span class="lb-rank">${medal}</span>
                <span class="lb-name">${escapeHtml(entry.n)}${isMe ? ' <em>вы</em>' : ''}</span>
                <span class="lb-score">${entry.s}</span>
                <span class="lb-date">${date}</span>
            </div>`;
        }).join('');
    }

    if (currentAccount) {
        const myIndex = clean.findIndex(entry => entry.k === currentAccount.id);
        if (myIndex >= 0) {
            lbStatus.textContent = `Ваше место: ${myIndex + 1} · ваш рекорд: ${clean[myIndex].s}`;
        } else {
            const best = currentAccountBest(diff);
            lbStatus.textContent = best > 0
                ? `Ваш рекорд: ${best} — пока не в топ-${LB_MAX}`
                : 'У вас пока нет рекорда на этой сложности';
        }
    } else {
        lbStatus.textContent = 'Войдите в аккаунт, чтобы попасть в таблицу лидеров';
    }
    if (lbJsonLink) lbJsonLink.href = `${API_BASE}/lb/${diff}`;
}

// ---------- Отправка результата после игры ----------
function setGameOverNote(text: string, options: { login?: boolean; retry?: boolean } = {}) {
    if (!gameOverNote) return;
    gameOverNote.textContent = text;
    if (gameOverAuthBtn) gameOverAuthBtn.hidden = !options.login;
    if (gameOverRetryBtn) gameOverRetryBtn.hidden = !options.retry;
}

function handleGameOverOnline() {
    if (!pendingRun) {
        setGameOverNote('Наберите очки, чтобы попасть в таблицу лидеров.');
        return;
    }
    if (!currentAccount) {
        setGameOverNote('Войдите в аккаунт, чтобы сохранить результат в таблице лидеров.', { login: true });
        return;
    }
    const best = currentAccountBest(pendingRun.difficulty);
    if (pendingRun.failed || pendingRun.score > best) {
        submitPendingRun(true);
        return;
    }
    setGameOverNote(`Лучший результат в аккаунте: ${best} — результат не улучшен.`);
}

async function saveAccountBest(diff, value) {
    const acc = currentAccount;
    if (!acc) throw new Error('Нет аккаунта');
    const improved = value > (acc.bests?.[diff] || 0);

    if (improved) {
        await patchAccount(acc.id, { bests: { [diff]: value } });
        acc.bests = { ...acc.bests, [diff]: value };
        if (currentAccount && currentAccount.id === acc.id) {
            saveSessionCache();
            refreshRecordDisplay();
            if (activeModal === 'profileModal') renderProfile();
        }
    }

    const path = `lb/${diff}`;
    const board = await apiGet(path);
    let scores = board && Array.isArray(board.scores) ? board.scores.filter(validScoreEntry) : [];
    const existing = scores.find(entry => entry.k === acc.id);
    if (!existing || value > existing.s) {
        scores = scores.filter(entry => entry.k !== acc.id);
        scores.push({ k: acc.id, n: acc.name, s: value, d: Date.now() });
    }
    scores.sort((a, b) => b.s - a.s || (a.d || 0) - (b.d || 0));
    scores = scores.slice(0, LB_MAX);

    await apiPost(path, { updated: Date.now(), scores });
    leaderboardCache[diff] = scores;
    await ensurePublicEntry(path);
    if (activeModal === 'leaderboardModal' && lbDifficulty === diff) {
        renderLeaderboard(diff, scores);
    }
    return improved;
}

async function submitPendingRun(force = false) {
    if (!pendingRun || submittingRun) return;
    if (!currentAccount) {
        if (isGameOver) handleGameOverOnline();
        return;
    }
    const run = pendingRun;
    const bestBefore = currentAccountBest(run.difficulty);
    if (!force && !run.failed && run.score <= bestBefore) {
        if (isGameOver) handleGameOverOnline();
        return;
    }

    submittingRun = true;
    if (isGameOver) setGameOverNote('Сохраняем результат в таблице лидеров…');
    try {
        const improved = await saveAccountBest(run.difficulty, run.score);
        if (pendingRun === run) pendingRun = null;
        if (isGameOver) {
            if (currentAccount) {
                setGameOverNote(improved
                    ? `🏆 Результат ${run.score} добавлен в таблицу лидеров!`
                    : 'Результат сохранён в таблице лидеров.');
            } else {
                handleGameOverOnline();
            }
        }
        showToast(improved ? `🏆 Новый рекорд: ${run.score}!` : 'Результат отправлен в таблицу лидеров');
    } catch (err) {
        run.failed = true;
        if (isGameOver) {
            setGameOverNote('Не удалось сохранить результат. Проверьте интернет и попробуйте ещё раз.', { retry: true });
        }
    } finally {
        submittingRun = false;
    }
}

refreshRecordDisplay();

// ===================== КОМАНДНЫЙ ОНЛАЙН-РЕЖИМ: КЛИЕНТ =====================
const SNAKE_PALETTE_BLUE: SnakePalette = {
    top: '#60a5fa', mid: '#3b82f6', bottom: '#2563eb', outline: '#1e40af', highlight: '#bfdbfe'
};
const SNAKE_PALETTE_RED: SnakePalette = {
    top: '#fca5a5', mid: '#ef4444', bottom: '#b91c1c', outline: '#7f1d1d', highlight: '#fecaca'
};
const TEAM_PALETTES: Record<TeamKey, SnakePalette> = {
    red: SNAKE_PALETTE_RED,
    blue: SNAKE_PALETTE_BLUE
};

function setMpText(el: HTMLElement | null, value: string): void {
    if (el && el.textContent !== value) el.textContent = value;
}

function setMpMessage(text: string, type = ''): void {
    if (!mpMessage) return;
    mpMessage.textContent = text || '';
    mpMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function setMpRoomMessage(text: string, type = ''): void {
    if (!mpRoomMessage) return;
    mpRoomMessage.textContent = text || '';
    mpRoomMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function teamDisplay(team: TeamKey): string {
    return team === 'red' ? '🔴 Красных' : '🔵 Синих';
}

function teamCountsInRoom(room: MpRoom): { red: number; blue: number } {
    const counts = { red: 0, blue: 0 };
    for (const player of room.players) {
        if (player.team === 'blue') counts.blue += 1;
        else counts.red += 1;
    }
    return counts;
}

function myMpPlayer(room: MpRoom | null = mpRoom): MpPlayer | null {
    if (!room) return null;
    return room.players.find(player => player.id === mpYouId) || null;
}

function selectMpTeam(team: string): void {
    if (team !== 'auto' && team !== 'red' && team !== 'blue') return;
    mpTeamChoice = team;
    document.querySelectorAll<HTMLElement>('#mpTeamPick .mp-team-choice').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.team === team);
    });
}

function setMpEntryBusy(busy: boolean): void {
    if (mpQuickBtn) {
        mpQuickBtn.disabled = busy;
        mpQuickBtn.textContent = busy ? 'Подключение…' : '⚡ Быстрая игра';
    }
    if (mpCreateBtn) {
        mpCreateBtn.disabled = busy;
        mpCreateBtn.textContent = busy ? 'Подключение…' : '➕ Создать комнату';
    }
    if (mpJoinBtn) mpJoinBtn.disabled = busy;
}

function openMultiplayer(): void {
    if (!currentAccount) {
        openAuthModal('login');
        setAuthMessage('Войдите в аккаунт, чтобы играть в командах.', '');
        return;
    }
    if (!mpRoom) setMpMessage('');
    renderMpRoomView();
    showModal('multiplayerModal');
}

function quickMatch(): void {
    connectMp('quick');
}

function createMpRoom(): void {
    connectMp('create');
}

function joinMpRoom(): void {
    connectMp('join');
}

function connectMp(mode: 'quick' | 'create' | 'join', roomCode = ''): void {
    if (mpSocket || mpConnecting) return;
    if (!currentAccount) {
        openAuthModal('login');
        setAuthMessage('Войдите в аккаунт, чтобы играть в командах.', '');
        return;
    }
    let code = '';
    if (mode === 'join') {
        code = (mpRoomCode ? mpRoomCode.value || '' : '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,6}$/.test(code)) {
            setMpMessage('Введите код комнаты из 5 символов.', 'error');
            return;
        }
    }

    setMpMessage('Подключение к серверу комнат…', '');
    setMpEntryBusy(true);
    mpConnecting = true;

    const params = new URLSearchParams({ mode, name: currentAccount.name, team: mpTeamChoice });
    if (mode === 'join') params.set('room', code);

    let ws: WebSocket;
    try {
        ws = new WebSocket(`${MP_WS_URL}?${params.toString()}`);
    } catch (err) {
        mpConnecting = false;
        setMpEntryBusy(false);
        setMpMessage('Не удалось подключиться к серверу комнат.', 'error');
        return;
    }
    mpSocket = ws;

    ws.addEventListener('message', (event) => {
        if (mpSocket !== ws) return;
        let msg: any;
        try { msg = JSON.parse(String(event.data)); } catch (err) { return; }
        if (msg && typeof msg === 'object') handleMpMessage(msg);
    });

    ws.addEventListener('close', (event) => {
        if (mpSocket !== ws) return;
        mpSocket = null;
        mpConnecting = false;
        const wasInRoom = !!mpRoom;
        const lastMessage = mpMessage ? mpMessage.textContent || '' : '';
        const reason = event.reason && event.reason !== 'leave' && event.reason !== 'error' ? event.reason : '';
        resetMpState();
        setMpEntryBusy(false);
        if (wasInRoom) {
            if (activeModal === 'multiplayerModal') closeModals();
            showToast(reason || 'Соединение с комнатой потеряно');
            startGame(true);
        } else if (activeModal === 'multiplayerModal') {
            if (!lastMessage || lastMessage.indexOf('Подключение') === 0) {
                setMpMessage('Не удалось подключиться к серверу комнат. Попробуйте ещё раз.', 'error');
            }
        }
    });

    ws.addEventListener('error', () => {
        if (mpSocket !== ws) return;
        if (activeModal === 'multiplayerModal' && !mpRoom) {
            setMpMessage('Ошибка соединения с сервером комнат. Попробуйте ещё раз.', 'error');
        }
    });
}

function handleMpMessage(msg: any): void {
    if (typeof msg.now === 'number') mpClockOffset = msg.now - Date.now();
    const gridValue = typeof msg.grid === 'number'
        ? msg.grid
        : (msg.room && typeof msg.room.grid === 'number' ? msg.room.grid : null);
    if (gridValue && isFinite(gridValue) && gridValue >= 8 && gridValue <= 200) {
        mpGrid = Math.round(gridValue);
    }

    if (msg.type === 'welcome') {
        mpConnecting = false;
        mpYouId = msg.you && msg.you.id ? msg.you.id : '';
        mpRoom = msg.room as MpRoom;
        mpState = null;
        mpPrevSnakes.clear();
        mpRoomSignature = '';
        enterMultiplayerMode();
        setMpEntryBusy(false);
        setMpMessage('');
        setMpRoomMessage('');
        updateMpUi();
        if (activeModal === 'multiplayerModal') closeModals();
        const wasPlaying = mpRoom && mpRoom.state === 'playing';
        showToast(wasPlaying
            ? 'Раунд уже идёт — вы сыграете в следующем.'
            : `Вы в команде ${teamDisplay(msg.you.team)}`);
        return;
    }

    if (msg.type === 'room') {
        if (!mpYouId) return;
        const previousState = mpRoom ? mpRoom.state : null;
        mpRoom = msg.room as MpRoom;
        if (mpRoom && mpRoom.state !== previousState) setMpRoomMessage('');
        updateMpUi();
        return;
    }

    if (msg.type === 'roundStart') {
        mpRoom = msg.room as MpRoom;
        mpState = msg.tick as MpTick;
        mpPrevSnakes.clear();
        mpTickMs = msg.tickMs || (mpRoom && mpRoom.tickMs) || 140;
        mpLastTickAt = performance.now();
        mpRoomSignature = '';
        if (activeModal === 'multiplayerModal') closeModals();
        setMpRoomMessage('');
        updateMpUi();
        playTone(660, 0.12, 'triangle', 0.07);
        return;
    }

    if (msg.type === 'tick') {
        if (!mpRoom || mpRoom.state !== 'playing') return;
        const prev = new Map<string, MpPrevSnake>();
        if (mpState) {
            for (const snake of mpState.snakes) prev.set(snake.id, { cells: snake.cells, dir: snake.dir });
        }
        mpPrevSnakes = prev;
        mpState = msg as MpTick;
        mpTickMs = msg.tickMs || 140;
        mpLastTickAt = performance.now();
        if (msg.teamScores) mpRoom.teamScores = msg.teamScores;
        if (msg.roundWins) mpRoom.roundWins = msg.roundWins;
        if (Array.isArray(msg.players)) {
            const byId = new Map<string, MpPlayerTick>();
            for (const p of msg.players) byId.set(p.id, p);
            for (const p of mpRoom.players) {
                const tickPlayer = byId.get(p.id);
                if (tickPlayer) {
                    p.score = tickPlayer.score;
                    p.alive = tickPlayer.alive;
                }
            }
        }
        updateMpUi();
        return;
    }

    if (msg.type === 'roundOver') {
        mpRoom = msg.room as MpRoom;
        mpState = null;
        mpPrevSnakes.clear();
        mpRoomSignature = '';
        setMpRoomMessage('');
        updateMpUi();
        const result: MpRoundResult | null = msg.result || (mpRoom ? mpRoom.lastResult : null);
        if (result) {
            const me = myMpPlayer();
            if (result.winner === 'draw') playTone(440, 0.2, 'sine', 0.07);
            else if (me && me.team === result.winner) {
                playTone(880, 0.11, 'triangle', 0.08);
                setTimeout(() => playTone(1100, 0.16, 'triangle', 0.08), 120);
            } else playTone(220, 0.24, 'sawtooth', 0.06);
        }
        return;
    }

    if (msg.type === 'error') {
        const text = typeof msg.message === 'string' && msg.message ? msg.message : 'Ошибка комнаты.';
        if (mpRoom) {
            setMpRoomMessage(text, 'error');
            showToast(text);
        } else {
            setMpMessage(text, 'error');
            setMpEntryBusy(false);
        }
    }
}

function enterMultiplayerMode(): void {
    if (gameLoop) {
        clearInterval(gameLoop);
        gameLoop = null;
    }
    if (resetJoystickFn) resetJoystickFn();
    isPaused = false;
    isGameOver = false;
    isWaitingForStart = true;
    pendingRun = null;
    startHint.style.display = 'none';
    gameOverScreen.style.display = 'none';
    difficultyBar.hidden = true;
    mpHud.hidden = false;
    document.documentElement.classList.add('mp-active');
    startBtn.textContent = '👥 Комната';
}

function resetMpState(): void {
    mpRoom = null;
    mpState = null;
    mpYouId = '';
    mpPrevSnakes.clear();
    mpRoomSignature = '';
    mpConnecting = false;
    mpClockOffset = 0;
    mpGrid = 40;
    difficultyBar.hidden = false;
    mpHud.hidden = true;
    mpOverlay.hidden = true;
    mpEntryView.hidden = false;
    mpRoomView.hidden = true;
    document.documentElement.classList.remove('mp-active');
    setMpMessage('');
    setMpRoomMessage('');
}

function disconnectMultiplayer(): void {
    const ws = mpSocket;
    mpSocket = null;
    if (ws) {
        try {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'leave' }));
            ws.close(1000, 'leave');
        } catch (err) { /* соединение уже закрыто */ }
    }
    resetMpState();
}

function leaveMultiplayer(): void {
    const wasInRoom = !!(mpSocket || mpRoom);
    disconnectMultiplayer();
    if (activeModal === 'multiplayerModal') closeModals();
    if (wasInRoom) {
        showToast('Вы вышли из комнаты');
        startGame(true);
    }
}

function startMpRound(): void {
    if (!mpSocket || mpSocket.readyState !== WebSocket.OPEN) return;
    setMpRoomMessage('');
    mpSocket.send(JSON.stringify({ type: 'start' }));
}

function switchMpTeam(): void {
    if (!mpSocket || mpSocket.readyState !== WebSocket.OPEN || !mpRoom) return;
    const me = myMpPlayer();
    if (!me) return;
    const target: TeamKey = me.team === 'red' ? 'blue' : 'red';
    setMpRoomMessage('');
    mpSocket.send(JSON.stringify({ type: 'team', team: target }));
}

function copyMpCode(): void {
    if (!mpRoom) return;
    const code = mpRoom.code;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code)
            .then(() => showToast('Код комнаты скопирован'))
            .catch(() => showToast(`Код комнаты: ${code}`));
    } else {
        showToast(`Код комнаты: ${code}`);
    }
}

function updateMpUi(): void {
    if (!mpRoom) {
        mpHud.hidden = true;
        mpOverlay.hidden = true;
        return;
    }
    mpHud.hidden = false;
    difficultyBar.hidden = true;
    const scores = mpRoom.teamScores || { red: 0, blue: 0 };
    setMpText(mpRedScore, String(scores.red || 0));
    setMpText(mpBlueScore, String(scores.blue || 0));
    updateMpCountdown();
    renderMpRoomViewIfChanged();
}

function updateMpCountdown(): void {
    if (!mpRoom) return;
    const room = mpRoom;
    const now = Date.now() + mpClockOffset;
    let timerText = '—';
    let roundText = 'Лобби';
    let roomStateText = 'Ожидание игроков';

    if (room.state === 'playing') {
        const remainingMs = mpState
            ? Math.max(0, mpState.remaining - (performance.now() - mpLastTickAt))
            : Math.max(0, (room.roundEndsAt || now) - now);
        const sec = Math.max(0, Math.ceil(remainingMs / 1000));
        timerText = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        roundText = `Раунд ${room.round} · 🏆 ${room.roundWins.red}:${room.roundWins.blue}`;
        roomStateText = `Раунд ${room.round} идёт`;
    } else if (room.state === 'lobby') {
        if (room.startAt != null) {
            const sec = Math.max(0, Math.ceil((room.startAt - now) / 1000));
            timerText = String(sec);
            roundText = 'Старт';
            roomStateText = `Старт через ${sec} с`;
        } else {
            roundText = 'Лобби';
            roomStateText = 'Ожидание игроков';
        }
    } else if (room.state === 'roundOver') {
        if (room.nextAt != null) {
            const sec = Math.max(0, Math.ceil((room.nextAt - now) / 1000));
            timerText = String(sec);
            roundText = `Раунд ${room.round} завершён`;
            roomStateText = `Следующий раунд через ${sec} с`;
        } else {
            roundText = `Раунд ${room.round} завершён`;
            roomStateText = 'Ожидание игроков';
        }
    }
    setMpText(mpTimer, timerText);
    setMpText(mpRoundLabel, roundText);
    setMpText(mpRoomState, roomStateText);
    renderMpOverlay(now);
}

function renderMpOverlay(now: number): void {
    if (!mpRoom) {
        mpOverlay.hidden = true;
        return;
    }
    const room = mpRoom;
    const me = myMpPlayer();
    if (room.state === 'playing') {
        mpOverlay.hidden = true;
        return;
    }
    mpOverlay.hidden = false;
    let title = `Комната ${room.code}`;
    let showScore = false;
    let red = '0';
    let blue = '0';
    let text = '';

    if (room.state === 'lobby') {
        const counts = teamCountsInRoom(room);
        const myTeamText = me ? `Вы в команде ${teamDisplay(me.team)}.` : '';
        text = `${myTeamText}\nИгроки: 🔴 ${counts.red} / ${room.maxTeam} · 🔵 ${counts.blue} / ${room.maxTeam}`.trim();
        if (room.startAt != null) {
            const sec = Math.max(0, Math.ceil((room.startAt - now) / 1000));
            text += `\nСтарт через ${sec} с…`;
        } else if (counts.red > 0 && counts.blue > 0) {
            text += room.hostId === mpYouId
                ? '\nНажмите «Открыть комнату» и запустите матч.'
                : '\nЖдём, пока создатель комнаты начнёт матч.';
        } else {
            text += '\nНужны игроки в обеих командах.';
        }
    } else if (room.state === 'roundOver') {
        const result = room.lastResult;
        if (result) {
            title = result.winner === 'draw'
                ? '🤝 Ничья'
                : result.winner === 'red' ? '🏆 Победа красных!' : '🏆 Победа синих!';
            showScore = true;
            red = String(result.red);
            blue = String(result.blue);
            const lines: string[] = [];
            if (me) {
                lines.push(result.winner === 'draw'
                    ? 'Раунд завершён вничью.'
                    : result.winner === me.team ? 'Ваша команда победила!' : 'Ваша команда уступила.');
                lines.push(`Ваш счёт в раунде: ${me.score || 0}.`);
            }
            if (room.nextAt != null) {
                const sec = Math.max(0, Math.ceil((room.nextAt - now) / 1000));
                lines.push(`Следующий раунд через ${sec} с.`);
            } else {
                lines.push('Ждём игроков в обеих командах.');
            }
            text = lines.join('\n');
        } else {
            text = 'Раунд завершён.';
        }
    }

    mpOverlayScore.hidden = !showScore;
    setMpText(mpOverlayTitle, title);
    setMpText(mpOverlayRed, red);
    setMpText(mpOverlayBlue, blue);
    setMpText(mpOverlayText, text);
}

function renderMpTeamPlayers(container: HTMLElement, room: MpRoom, team: TeamKey): void {
    const players = room.players
        .filter(player => player.team === team)
        .slice()
        .sort((a, b) => (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name, 'ru'));
    if (!players.length) {
        container.innerHTML = '<div class="mp-empty-team">Пока никого</div>';
        return;
    }
    const showDead = room.state === 'playing' || room.state === 'roundOver';
    container.innerHTML = players.map(player => {
        const isMe = player.id === mpYouId;
        const dead = showDead && !player.alive;
        const hostTag = player.id === room.hostId ? ' 👑' : '';
        const meTag = isMe ? ' <em>вы</em>' : '';
        const meta = `${player.score || 0}${dead ? ' 💀' : ''}`;
        return `<div class="mp-player${isMe ? ' me' : ''}${dead ? ' dead' : ''}">`
            + `<span class="mp-player-name">${escapeHtml(player.name)}${hostTag}${meTag}</span>`
            + `<span class="mp-player-meta">${meta}</span>`
            + '</div>';
    }).join('');
}

function renderMpRoomViewIfChanged(): void {
    if (!mpRoom) return;
    const signature = JSON.stringify(mpRoom);
    if (signature === mpRoomSignature) return;
    mpRoomSignature = signature;
    renderMpRoomView();
}

function renderMpRoomView(): void {
    if (!mpRoom) {
        mpEntryView.hidden = false;
        mpRoomView.hidden = true;
        mpRoomSignature = '';
        return;
    }
    const room = mpRoom;
    mpEntryView.hidden = true;
    mpRoomView.hidden = false;
    mpRoomSignature = JSON.stringify(room);

    setMpText(mpRoomCodeLabel, room.code);
    setMpText(mpRedWins, `🏆 ${room.roundWins.red || 0}`);
    setMpText(mpBlueWins, `🏆 ${room.roundWins.blue || 0}`);
    renderMpTeamPlayers(mpRedPlayers, room, 'red');
    renderMpTeamPlayers(mpBluePlayers, room, 'blue');

    const counts = teamCountsInRoom(room);
    const bothTeams = counts.red > 0 && counts.blue > 0;
    const me = myMpPlayer(room);
    const isHost = room.hostId === mpYouId;

    mpStartBtn.hidden = !isHost || room.state === 'playing';
    mpStartBtn.disabled = !bothTeams;
    mpStartBtn.textContent = room.state === 'roundOver' ? '▶️ Следующий раунд' : '▶️ Начать матч';

    const targetTeam: TeamKey = me && me.team === 'red' ? 'blue' : 'red';
    mpSwitchBtn.hidden = room.state === 'playing';
    mpSwitchBtn.disabled = counts[targetTeam] >= room.maxTeam;
    mpSwitchBtn.textContent = `🔁 Перейти в ${targetTeam === 'red' ? '🔴 Красные' : '🔵 Синие'}`;

    const hostPlayer = room.players.find(player => player.id === room.hostId);
    let hint = me ? `Вы в команде ${teamDisplay(me.team)}. ` : '';
    hint += 'Управление: WASD / стрелки, свайпы или джойстик. Змейки проходят сквозь друг друга — опасны только стены и собственное тело. Если вы выбыли — ждите следующий раунд.';
    if (!isHost && room.state !== 'playing' && hostPlayer) hint += ` Создатель комнаты: ${hostPlayer.name}.`;
    setMpText(mpRoomHint, hint);
}

function drawSnakeLabel(name: string, head: Cell, team: TeamKey, isMe: boolean): void {
    const x = head.x * renderCell + renderCell / 2;
    const y = Math.max(15, head.y * renderCell + renderCell / 2 - renderCell * 0.68);
    const fontSize = Math.max(11, Math.round(renderCell * (isMe ? 0.5 : 0.44)));
    ctx.save();
    ctx.font = `700 ${fontSize}px 'Segoe UI', Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 32, 11, 0.85)';
    ctx.strokeText(name, x, y);
    ctx.fillStyle = isMe ? '#ffe082' : (team === 'red' ? '#ffd0cc' : '#d6ebff');
    ctx.fillText(name, x, y);
    ctx.restore();
}

function drawMultiplayerScene(): void {
    renderCell = canvas.width / Math.max(1, mpGrid);
    clearCanvas();
    drawGrid();
    if (!mpRoom || mpRoom.state !== 'playing' || !mpState) return;

    for (const apple of mpState.apples || []) drawAppleAt(apple);

    const elapsed = performance.now() - mpLastTickAt;
    const alpha = mpTickMs > 0 ? Math.max(0, Math.min(1, elapsed / mpTickMs)) : 1;
    for (const snake of mpState.snakes || []) {
        const previous = mpPrevSnakes.get(snake.id);
        let cells = snake.cells;
        if (previous && previous.cells.length) {
            cells = snake.cells.map((cell, index) => {
                const prev = previous.cells[index] || previous.cells[previous.cells.length - 1] || cell;
                return {
                    x: prev.x + (cell.x - prev.x) * alpha,
                    y: prev.y + (cell.y - prev.y) * alpha
                };
            });
        }
        drawSnakeBody(cells, snake.dir, TEAM_PALETTES[snake.team] || SNAKE_PALETTE_BLUE, null, snake.dir);
        if (cells.length) drawSnakeLabel(snake.name, cells[0], snake.team, snake.id === mpYouId);
    }
}

window.setInterval(updateMpCountdown, 200);

// Начальная позиция в центре
let startX: number = Math.floor(tileCount / 2);
let startY: number = Math.floor(tileCount / 2);

let snake: Cell[] = [{ x: startX, y: startY }, { x: startX - 1, y: startY }];
let apples: Cell[] = [];
// 5% поля занято яблоками: 20×20 клеток → 20 яблок
const APPLE_COUNT: number = Math.max(1, Math.floor(tileCount * tileCount * 0.05));
let direction: Direction = 'RIGHT';
// pending1 — ближайший запланированный поворот, pending2 — одна запомненная клавиша «на потом»
let pending1: Direction | null = null;
let pending2: Direction | null = null;
let lastRenderedDirection: Direction | null = null;
let currentSpeed: number = speed;
let prevSnake: Cell[] = snake.map(segment => ({ ...segment }));
let lastTickTime: number = performance.now();
let scalePattern: CanvasPattern | null = null;
// Рот змейки открывается на короткое время, когда она съедает яблоко.
let mouthStartTime: number = -Infinity;
const MOUTH_DURATION: number = 340;

// Заранее отрисованная сетка (для производительности), кэш по числу клеток поля
const gridCanvases = new Map<number, HTMLCanvasElement>();
function getGridCanvas(count: number): HTMLCanvasElement {
    const cached = gridCanvases.get(count);
    if (cached) return cached;

    const cell = canvas.width / count;
    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = canvas.width;
    gridCanvas.height = canvas.height;
    const g = gridCanvas.getContext('2d') as CanvasRenderingContext2D;

    // Шахматное зелёное поле, как на референсе
    g.fillStyle = '#aad95b';
    g.fillRect(0, 0, canvas.width, canvas.height);

    g.fillStyle = '#9ccf4b';
    for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
            if ((x + y) % 2 === 1) {
                g.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
            }
        }
    }

    // Едва заметные линии сетки
    g.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    g.lineWidth = 1;
    for (let i = 0; i <= count; i++) {
        const pos = Math.round(i * cell) + 0.5;
        g.beginPath();
        g.moveTo(pos, 0);
        g.lineTo(pos, canvas.height);
        g.stroke();
        g.beginPath();
        g.moveTo(0, pos);
        g.lineTo(canvas.width, pos);
        g.stroke();
    }

    gridCanvases.set(count, gridCanvas);
    return gridCanvas;
}

function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function drawGrid() {
    const count = Math.max(1, Math.round(canvas.width / renderCell));
    ctx.drawImage(getGridCanvas(count), 0, 0);
}

// Текстура чешуи для тела змейки
function getScalePattern() {
    if (scalePattern) return scalePattern;

    const tile = document.createElement('canvas');
    tile.width = 20;
    tile.height = 20;
    const p = tile.getContext('2d');

    // Чешуйки: перекрывающиеся дуги в шахматном порядке
    p.lineWidth = 1.6;
    for (let row = -1; row <= 2; row++) {
        for (let col = -1; col <= 3; col++) {
            const cx = col * 10 + (row % 2 === 0 ? 0 : 5);
            const cy = row * 10 + 2;

            p.strokeStyle = 'rgba(8, 38, 16, 0.85)';
            p.beginPath();
            p.arc(cx, cy, 5.5, 0, Math.PI);
            p.stroke();

            p.strokeStyle = 'rgba(170, 235, 150, 0.5)';
            p.lineWidth = 1;
            p.beginPath();
            p.arc(cx, cy - 1, 4.2, 0.25, Math.PI - 0.25);
            p.stroke();
            p.lineWidth = 1.6;
        }
    }

    scalePattern = ctx.createPattern(tile, 'repeat');
    return scalePattern;
}

// Реалистичное яблоко
function drawAppleAt(apple) {
    const cx = apple.x * renderCell + renderCell / 2;
    const cy = apple.y * renderCell + renderCell / 2;
    const r = renderCell * 0.34;

    const applePath = () => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.62);
        ctx.bezierCurveTo(cx - r * 0.55, cy - r * 1.05, cx - r * 1.12, cy - r * 0.52, cx - r * 0.98, cy + r * 0.05);
        ctx.bezierCurveTo(cx - r * 0.88, cy + r * 0.62, cx - r * 0.45, cy + r * 0.98, cx - r * 0.05, cy + r * 0.92);
        ctx.bezierCurveTo(cx, cy + r * 0.9, cx, cy + r * 0.9, cx + r * 0.05, cy + r * 0.92);
        ctx.bezierCurveTo(cx + r * 0.45, cy + r * 0.98, cx + r * 0.88, cy + r * 0.62, cx + r * 0.98, cy + r * 0.05);
        ctx.bezierCurveTo(cx + r * 1.12, cy - r * 0.52, cx + r * 0.55, cy - r * 1.05, cx, cy - r * 0.62);
        ctx.closePath();
    };

    // Мягкая тень под яблоком
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = r * 0.35;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.1, cy + r * 0.98, r * 0.8, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Основа яблока с объёмным градиентом
    applePath();
    const bodyGrad = ctx.createRadialGradient(
        cx - r * 0.38, cy - r * 0.38, r * 0.08,
        cx, cy, r * 1.35
    );
    bodyGrad.addColorStop(0, '#ff8a5c');
    bodyGrad.addColorStop(0.25, '#f44336');
    bodyGrad.addColorStop(0.6, '#c62828');
    bodyGrad.addColorStop(0.85, '#8e1414');
    bodyGrad.addColorStop(1, '#5a0a0a');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Внутренние детали, обрезанные по силуэту
    ctx.save();
    applePath();
    ctx.clip();

    // Боковые красные полосы-переходы оттенка
    let streaks = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    streaks.addColorStop(0, 'rgba(255, 170, 120, 0.22)');
    streaks.addColorStop(0.45, 'rgba(255, 80, 60, 0)');
    streaks.addColorStop(1, 'rgba(70, 0, 0, 0.35)');
    ctx.fillStyle = streaks;
    ctx.fillRect(cx - r * 1.3, cy - r * 1.2, r * 2.6, r * 2.6);

    // Отражённый свет снизу
    const refl = ctx.createRadialGradient(
        cx + r * 0.25, cy + r * 0.72, r * 0.05,
        cx + r * 0.25, cy + r * 0.72, r * 0.6
    );
    refl.addColorStop(0, 'rgba(255, 130, 90, 0.4)');
    refl.addColorStop(1, 'rgba(255, 130, 90, 0)');
    ctx.fillStyle = refl;
    ctx.fillRect(cx - r * 1.3, cy - r * 1.2, r * 2.6, r * 2.6);

    // Основной глянцевый блик
    const gloss = ctx.createRadialGradient(
        cx - r * 0.42, cy - r * 0.42, r * 0.02,
        cx - r * 0.42, cy - r * 0.42, r * 0.45
    );
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gloss.addColorStop(0.35, 'rgba(255, 255, 255, 0.3)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.42, cy - r * 0.42, r * 0.45, r * 0.3, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Яркая точка-блик
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.46, cy - r * 0.5, r * 0.14, r * 0.065, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Впадинка у плодоножки
    const dimple = ctx.createRadialGradient(
        cx, cy - r * 0.68, r * 0.02,
        cx, cy - r * 0.68, r * 0.36
    );
    dimple.addColorStop(0, 'rgba(55, 8, 8, 0.65)');
    dimple.addColorStop(1, 'rgba(55, 8, 8, 0)');
    ctx.fillStyle = dimple;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.68, r * 0.4, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Контур
    applePath();
    ctx.lineWidth = r * 0.045;
    ctx.strokeStyle = 'rgba(65, 8, 8, 0.55)';
    ctx.stroke();

    // Плодоножка
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3418';
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.64);
    ctx.quadraticCurveTo(cx + r * 0.1, cy - r * 0.92, cx + r * 0.28, cy - r * 1.02);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(165, 115, 65, 0.6)';
    ctx.lineWidth = r * 0.045;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.02, cy - r * 0.66);
    ctx.quadraticCurveTo(cx + r * 0.08, cy - r * 0.92, cx + r * 0.25, cy - r * 1.0);
    ctx.stroke();
    ctx.restore();

    // Листик
    ctx.save();
    ctx.translate(cx + r * 0.13, cy - r * 0.78);
    ctx.rotate(-0.45);
    const leafLen = r * 0.6;
    const leafW = r * 0.24;
    const leafGrad = ctx.createLinearGradient(0, 0, leafLen, 0);
    leafGrad.addColorStop(0, '#2e7d32');
    leafGrad.addColorStop(0.5, '#66bb6a');
    leafGrad.addColorStop(1, '#1b5e20');
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(leafLen * 0.3, -leafW * 1.5, leafLen * 0.75, -leafW * 1.2, leafLen, 0);
    ctx.bezierCurveTo(leafLen * 0.75, leafW * 0.95, leafLen * 0.3, leafW * 1.0, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 60, 20, 0.65)';
    ctx.lineWidth = r * 0.03;
    ctx.stroke();
    // Прожилка листа
    ctx.strokeStyle = 'rgba(205, 240, 185, 0.55)';
    ctx.lineWidth = r * 0.028;
    ctx.beginPath();
    ctx.moveTo(leafLen * 0.08, 0);
    ctx.quadraticCurveTo(leafLen * 0.5, -leafW * 0.1, leafLen * 0.88, -leafW * 0.06);
    ctx.stroke();
    ctx.restore();
}

function drawApples() {
    for (const apple of apples) {
        drawAppleAt(apple);
    }
}

// Свободные клетки (не занятые змейкой и другими яблоками)
function getFreeCells(): Cell[] {
    const occupied = new Set<string>();
    for (const segment of snake) occupied.add(segment.x + ',' + segment.y);
    for (const apple of apples) occupied.add(apple.x + ',' + apple.y);

    const free: Cell[] = [];
    for (let y = 0; y < tileCount; y++) {
        for (let x = 0; x < tileCount; x++) {
            if (!occupied.has(x + ',' + y)) free.push({ x, y });
        }
    }
    return free;
}

// Досыпает яблоки до 5, пока хватает свободных клеток
function refillApples() {
    if (apples.length >= APPLE_COUNT) return;

    const free = getFreeCells();
    while (apples.length < APPLE_COUNT && free.length > 0) {
        const index = Math.floor(Math.random() * free.length);
        apples.push(free.splice(index, 1)[0]);
    }
}

function spawnApples() {
    apples = [];
    refillApples();
}

function updateGame(): boolean {
    prevSnake = snake.map(segment => ({ ...segment }));
    lastTickTime = performance.now();

    // Применяем запомненное направление; следующий запомненный поворот сдвигаем вперёд
    if (pending1) {
        direction = pending1;
        pending1 = pending2;
        pending2 = null;
    }

    const head = { ...snake[0] };
    if (direction === 'UP') head.y -= 1;
    else if (direction === 'DOWN') head.y += 1;
    else if (direction === 'LEFT') head.x -= 1;
    else if (direction === 'RIGHT') head.x += 1;

    // Проверка на столкновение со стенами или собственным телом
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
        gameOver();
        return false;
    }

    if (snake.some((segment, index) => index !== 0 && segment.x === head.x && segment.y === head.y)) {
        gameOver();
        return false;
    }

    snake.unshift(head);

    // Проверка на поедание яблока
    const eatenIndex = apples.findIndex(a => a.x === head.x && a.y === head.y);
    if (eatenIndex !== -1) {
        apples.splice(eatenIndex, 1);
        mouthStartTime = performance.now();
        playTone(660, 0.1, 'triangle', 0.09);
        score += 10;
        if (score > (highScores[difficulty] || 0)) {
            highScores[difficulty] = score;
            saveHighScores();
        }
        if (score > highScore) {
            highScore = score;
            highScoreElement.textContent = String(highScore);
        }

        // Ускорение игры (пропорционально выбранной сложности)
        const minSpeed = speed / 3;
        const newSpeed = Math.max(minSpeed, speed * (1 - Math.floor(score / 100) * 0.0133));
        if (newSpeed !== currentSpeed) {
            currentSpeed = newSpeed;
            if (gameLoop) {
                clearInterval(gameLoop);
                gameLoop = setInterval(gameLoopFn, currentSpeed);
            }
        }

        scoreElement.textContent = String(score);
        refillApples();
    } else {
        snake.pop();
    }
    
    return true;
}

const DIRECTION_ANGLES: Record<Direction, number> = { RIGHT: 0, DOWN: Math.PI / 2, LEFT: Math.PI, UP: -Math.PI / 2 };

function getInterpolatedSnake(alpha: number): Cell[] {
    return snake.map((segment, i) => {
        const prev = prevSnake[i] || prevSnake[prevSnake.length - 1] || segment;
        return {
            x: prev.x + (segment.x - prev.x) * alpha,
            y: prev.y + (segment.y - prev.y) * alpha
        };
    });
}

function traceBodyPath(pts: Cell[]): void {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
}

function drawSnakeBody(
    segments: Cell[],
    dir: Direction,
    palette: SnakePalette,
    mouth: { dir: Direction; openness: number } | null = null,
    lookDir: Direction = dir
): void {
    if (!segments.length) return;
    const pts = segments.map(s => ({
        x: s.x * renderCell + renderCell / 2,
        y: s.y * renderCell + renderCell / 2
    }));

    const thickness = renderCell * 0.72;

    // Мягкая тень под змейкой
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(20, 45, 15, 0.45)';
    ctx.shadowBlur = renderCell * 0.18;
    ctx.shadowOffsetY = renderCell * 0.08;
    ctx.strokeStyle = 'rgba(20, 45, 15, 0.28)';
    ctx.lineWidth = thickness;
    traceBodyPath(pts);
    ctx.stroke();
    ctx.restore();

    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    const grad = ctx.createLinearGradient(
        Math.min(...xs), Math.min(...ys),
        Math.max(...xs), Math.max(...ys)
    );
    grad.addColorStop(0, palette.top);
    grad.addColorStop(0.5, palette.mid);
    grad.addColorStop(1, palette.bottom);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Тёмный контур
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = thickness + renderCell * 0.05;
    traceBodyPath(pts);
    ctx.stroke();

    // Тело
    ctx.strokeStyle = grad;
    ctx.lineWidth = thickness;
    traceBodyPath(pts);
    ctx.stroke();

    // Мягкий блик сверху
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = palette.highlight;
    ctx.lineWidth = thickness * 0.26;
    ctx.translate(-thickness * 0.08, -thickness * 0.12);
    traceBodyPath(pts);
    ctx.stroke();

    ctx.restore();

    if (mouth && mouth.openness > 0.01) {
        drawSnakeMouth(pts[0], mouth.dir, mouth.openness, palette.outline);
    }

    drawSnakeEyes(pts[0], lookDir, palette.outline);
}

function drawSnake(alpha: number): void {
    const segments = getInterpolatedSnake(alpha);
    const mouthProgress = (performance.now() - mouthStartTime) / MOUTH_DURATION;
    const mouth = mouthProgress >= 0 && mouthProgress <= 1
        ? { dir: direction, openness: Math.sin(Math.PI * mouthProgress) }
        : null;
    drawSnakeBody(segments, direction, SNAKE_PALETTE_BLUE, mouth, pending1 || direction);
}

// Открытый рот на момент поедания яблока
function drawSnakeMouth(head: Cell, dir: Direction, openness: number, outline = '#1e3a8a'): void {
    if (openness <= 0.01) return;
    const dirs: Record<Direction, [number, number]> = { RIGHT: [1, 0], LEFT: [-1, 0], UP: [0, -1], DOWN: [0, 1] };
    const [dx, dy] = dirs[dir] || [1, 0];
    const angle = Math.atan2(dy, dx);

    const mx = head.x + dx * renderCell * 0.05;
    const my = head.y + dy * renderCell * 0.05;
    const radius = renderCell * (0.27 + 0.09 * openness);
    const halfAngle = 0.16 + 0.4 * openness;

    ctx.save();

    // Тёмная пасть
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.arc(mx, my, radius, angle - halfAngle, angle + halfAngle);
    ctx.closePath();
    const mouthGrad = ctx.createRadialGradient(mx, my, radius * 0.08, mx, my, radius);
    mouthGrad.addColorStop(0, '#5b1018');
    mouthGrad.addColorStop(0.65, '#2a0508');
    mouthGrad.addColorStop(1, '#120103');
    ctx.fillStyle = mouthGrad;
    ctx.fill();
    ctx.lineWidth = renderCell * 0.035;
    ctx.strokeStyle = outline;
    ctx.stroke();

    // Язык
    const tongueX = mx + dx * radius * 0.55;
    const tongueY = my + dy * radius * 0.55;
    ctx.beginPath();
    ctx.ellipse(tongueX, tongueY, radius * 0.32, radius * 0.15, angle, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6';
    ctx.fill();
    ctx.lineWidth = renderCell * 0.018;
    ctx.strokeStyle = 'rgba(157, 23, 77, 0.8)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mx + dx * radius * 0.18, my + dy * radius * 0.18);
    ctx.lineTo(tongueX + dx * radius * 0.22, tongueY + dy * radius * 0.22);
    ctx.stroke();

    // Маленькие зубы по краям пасти
    ctx.fillStyle = '#f8fafc';
    for (const side of [-1, 1]) {
        const toothAngle = angle + side * halfAngle * 0.72;
        const tx = mx + Math.cos(toothAngle) * radius * 0.82;
        const ty = my + Math.sin(toothAngle) * radius * 0.82;
        const nx = Math.cos(toothAngle + side * 0.22) * radius * 0.13;
        const ny = Math.sin(toothAngle + side * 0.22) * radius * 0.13;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + nx, ty + ny);
        ctx.lineTo(tx + Math.cos(toothAngle) * radius * 0.05, ty + Math.sin(toothAngle) * radius * 0.05);
        ctx.closePath();
        ctx.fill();
    }

    ctx.restore();
}

// Белые глаза-бусинки, как на референсе
function drawSnakeEyes(head: Cell, lookDirection: Direction = pending1 || direction, outline = '#1e3a8a'): void {
    const dirs: Record<Direction, [number, number]> = { RIGHT: [1, 0], LEFT: [-1, 0], UP: [0, -1], DOWN: [0, 1] };
    // Глаза сразу смотрят в сторону нажатой клавиши — мгновенная обратная связь
    const [dx, dy] = dirs[lookDirection] || [1, 0];
    const px = -dy, py = dx;

    const forward = renderCell * 0.13;
    const side = renderCell * 0.2;
    const eyeR = renderCell * 0.17;
    const pupilR = renderCell * 0.085;

    for (const s of [-1, 1]) {
        const ex = head.x + dx * forward + px * side * s;
        const ey = head.y + dy * forward + py * side * s;

        // Белок
        ctx.beginPath();
        ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = renderCell * 0.03;
        ctx.strokeStyle = outline;
        ctx.stroke();

        // Зрачок смотрит вперёд
        const pupX = ex + dx * pupilR * 0.75;
        const pupY = ey + dy * pupilR * 0.75;
        ctx.beginPath();
        ctx.arc(pupX, pupY, pupilR, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        // Блик
        ctx.beginPath();
        ctx.arc(pupX - pupilR * 0.3, pupY - pupilR * 0.3, pupilR * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.fill();
    }
}

function drawGame(alpha: number = 1): void {
    if (mpRoom) {
        drawMultiplayerScene();
        return;
    }
    renderCell = gridSize;
    clearCanvas();
    drawGrid();
    drawApples();
    drawSnake(alpha);

    if (isGameOver) {
        gameOverScreen.style.display = 'flex';
        finalScoreElement.textContent = String(score);
        startBtn.textContent = '🎮 Играть снова';
    }
}

function gameLoopFn() {
    return updateGame();
}

function animationFrame(now: number): void {
    let alpha = 1;
    if (!isPaused && !isGameOver && gameLoop) {
        alpha = (now - lastTickTime) / currentSpeed;
        alpha = Math.max(0, Math.min(1, alpha));
    }
    drawGame(alpha);
    requestAnimationFrame(animationFrame);
}

const DIR_VECTORS: Record<Direction, [number, number]> = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };

// Старт движения после первого нажатия клавиши направления
function startWithDirection(dir: Direction): void {
    if (isGameOver) return;
    if (!requireAccount()) return;

    isWaitingForStart = false;
    isPaused = false;
    direction = dir;
    pending1 = null;
    pending2 = null;

    const [dx, dy] = DIR_VECTORS[dir] || [1, 0];
    const head: Cell = { x: startX, y: startY };
    const tail: Cell = { x: startX - dx, y: startY - dy };
    if (tail.x < 0 || tail.x >= tileCount || tail.y < 0 || tail.y >= tileCount) {
        tail.x = startX - 1;
        tail.y = startY;
        direction = 'RIGHT';
    }

    snake = [head, tail];
    prevSnake = snake.map(segment => ({ ...segment }));

    // Убираем яблоки, оказавшиеся под новым положением змейки
    apples = apples.filter(a => !snake.some(s => s.x === a.x && s.y === a.y));
    refillApples();

    lastTickTime = performance.now();
    startHint.style.display = 'none';
    startBtn.textContent = '⏸️ Пауза';

    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(gameLoopFn, currentSpeed);
    drawGame(1);
    playTone(520, 0.06, 'sine', 0.05);
}

function startGame(force = false) {
    if (mpSocket || mpRoom) disconnectMultiplayer();
    if (!currentAccount && !force) {
        requireAccount();
        return;
    }
    isGameOver = false;
    isPaused = false;
    isWaitingForStart = true;
    score = 0;
    direction = 'RIGHT';
    pending1 = null;
    pending2 = null;
    lastRenderedDirection = null;
    currentSpeed = speed;
    
    startX = Math.floor(tileCount / 2);
    startY = Math.floor(tileCount / 2);
    snake = [{ x: startX, y: startY }, { x: startX - 1, y: startY }];
    prevSnake = snake.map(segment => ({ ...segment }));
    lastTickTime = performance.now();
    spawnApples();

    scoreElement.textContent = '0';
    refreshRecordDisplay();
    pendingRun = null;

    gameOverScreen.style.display = 'none';
    startHint.style.display = 'flex';
    updateStartHint();
    startBtn.textContent = currentAccount ? '▶️ Старт' : '👤 Войти';
    canvas.classList.remove('pulse');

    if (gameLoop) clearInterval(gameLoop);
    gameLoop = null;
    drawGame();
}

function updateDifficultyButtons() {
    document.querySelectorAll<HTMLElement>('.diff-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.diff === difficulty);
    });
}

function setDifficulty(key: string) {
    if (mpRoom) return;
    if (!(key in DIFFICULTIES) || key === difficulty) return;
    if (!requireAccount()) return;
    difficulty = key as DifficultyKey;
    localStorage.setItem('snakeDifficulty', key);
    speed = DIFFICULTIES[difficulty].baseSpeed;
    currentSpeed = speed;
    updateDifficultyButtons();
    refreshRecordDisplay();
    playTone(440, 0.08, 'sine', 0.06);
    startGame();
}

function togglePause() {
    if (mpRoom) return;
    if (isGameOver) return;
    if (!requireAccount()) return;

    // Если игра ещё не началась — Space/кнопка запускают движение
    if (isWaitingForStart) {
        startWithDirection(direction);
        return;
    }

    if (!gameLoop && !isPaused) return;

    if (isPaused) {
        isPaused = false;
        startBtn.textContent = '⏸️ Пауза';
        prevSnake = snake.map(segment => ({ ...segment }));
        lastTickTime = performance.now();
        gameLoop = setInterval(gameLoopFn, currentSpeed);
    } else {
        isPaused = true;
        clearInterval(gameLoop);
        gameLoop = null;
        startBtn.textContent = '▶️ Продолжить';
    }
}

function handleStartClick() {
    if (mpRoom) {
        openMultiplayer();
        return;
    }
    if (!requireAccount()) return;
    if (isGameOver) {
        startGame();
    } else if (isWaitingForStart) {
        startWithDirection(direction);
    } else {
        togglePause();
    }
}

function gameOver() {
    isGameOver = true;
    isWaitingForStart = false;
    clearInterval(gameLoop);
    gameLoop = null;
    startHint.style.display = 'none';
    playTone(180, 0.3, 'sawtooth', 0.07);

    pendingRun = score > 0 ? { score, difficulty } : null;
    handleGameOverOnline();
}

document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    const isEditable = !!target && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' || target.isContentEditable
    );

    if (e.key === 'Escape') {
        if (activeModal) {
            e.preventDefault();
            closeModals();
        }
        return;
    }

    // В полях ввода и открытых окнах клавиши игры не перехватываем
    if (isEditable || activeModal) return;

    const key = (e.key || '').toLowerCase();

    // В командном режиме клавиши только отправляют направление на сервер
    if (mpRoom) {
        const mpCodeMap: Record<string, Direction> = {
            ArrowUp: 'UP',
            ArrowDown: 'DOWN',
            ArrowLeft: 'LEFT',
            ArrowRight: 'RIGHT',
            KeyW: 'UP',
            KeyS: 'DOWN',
            KeyA: 'LEFT',
            KeyD: 'RIGHT'
        };
        const mpKeyMap: Record<string, Direction> = {
            'arrowup': 'UP',
            'arrowdown': 'DOWN',
            'arrowleft': 'LEFT',
            'arrowright': 'RIGHT',
            'w': 'UP', 'ц': 'UP',
            's': 'DOWN', 'ы': 'DOWN',
            'a': 'LEFT', 'ф': 'LEFT',
            'd': 'RIGHT', 'в': 'RIGHT'
        };
        const mpDirection = mpCodeMap[e.code] || mpKeyMap[key];
        if (mpDirection) {
            e.preventDefault();
            handleDirectionInput(mpDirection);
        }
        return;
    }

    if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        togglePause();
        return;
    }

    if (e.code === 'KeyR' || key === 'r' || key === 'к') {
        e.preventDefault();
        startGame();
        return;
    }

    // Определяем направление и по физической клавише (e.code),
    // и по символу (e.key) — на случай раскладок/встраиваемых браузеров
    const codeMap: Record<string, Direction> = {
        ArrowUp: 'UP',
        ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT',
        ArrowRight: 'RIGHT',
        KeyW: 'UP',
        KeyS: 'DOWN',
        KeyA: 'LEFT',
        KeyD: 'RIGHT'
    };
    const keyMap: Record<string, Direction> = {
        'arrowup': 'UP',
        'arrowdown': 'DOWN',
        'arrowleft': 'LEFT',
        'arrowright': 'RIGHT',
        'w': 'UP', 'ц': 'UP',
        's': 'DOWN', 'ы': 'DOWN',
        'a': 'LEFT', 'ф': 'LEFT',
        'd': 'RIGHT', 'в': 'RIGHT'
    };
    const newDirection = codeMap[e.code] || keyMap[key];

    if (!newDirection) return;
    e.preventDefault();

    handleDirectionInput(newDirection);
});

const OPPOSITE: Record<Direction, Direction> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

// Змейка запоминает нажатие и поворачивает в ближайший шаг.
// Храним максимум один запомненный поворот «на потом»; новое нажатие заменяет его.
function handleDirectionInput(newDir: Direction): void {
    if (mpRoom) {
        if (mpRoom.state === 'playing' && mpSocket && mpSocket.readyState === WebSocket.OPEN) {
            mpSocket.send(JSON.stringify({ type: 'dir', dir: newDir }));
        }
        return;
    }
    if (isGameOver) return;
    if (!requireAccount()) return;

    // Первое нажатие направления запускает движение змейки
    if (isWaitingForStart) {
        startWithDirection(newDir);
        return;
    }

    if (isPaused) return;

    // Клавиша текущего движения отменяет запланированные повороты
    if (newDir === direction) {
        pending1 = null;
        pending2 = null;
        return;
    }

    // Разворот на 180° напрямую запрещён
    if (newDir === OPPOSITE[direction]) {
        // Но он может быть вторым поворотом после уже запланированного первого
        if (pending1 && newDir !== OPPOSITE[pending1] && newDir !== pending1) {
            pending2 = newDir; // заменяет ранее запомненный поворот
        }
        return;
    }

    // Обычный поворот: последнее нажатие заменяет запланированное
    pending1 = newDir;
    pending2 = null;
}

// ===================== СЕНСОРНОЕ УПРАВЛЕНИЕ: ДЖОЙСТИК И СВАЙПЫ =====================
function initJoystick() {
    if (!joystick || !joystickKnob) return;
    let pointerId = null;
    let currentDir = null;

    const setDirVisual = (dir) => {
        joystick.classList.remove('dir-up', 'dir-down', 'dir-left', 'dir-right');
        if (dir) joystick.classList.add('dir-' + dir.toLowerCase());
    };

    const resetJoystick = () => {
        pointerId = null;
        currentDir = null;
        joystick.classList.remove('active');
        setDirVisual(null);
        joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    };
    resetJoystickFn = resetJoystick;

    const updateJoystick = (clientX, clientY) => {
        const rect = joystick.getBoundingClientRect();
        if (!rect.width) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        const maxOffset = Math.max(16, rect.width / 2 - joystickKnob.offsetWidth / 2 - 2);
        if (dist > maxOffset) {
            dx *= maxOffset / dist;
            dy *= maxOffset / dist;
        }
        joystickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

        const deadzone = Math.max(10, rect.width * 0.13);
        if (dist < deadzone) {
            if (currentDir) {
                currentDir = null;
                setDirVisual(null);
            }
            return;
        }
        const dir = Math.abs(dx) >= Math.abs(dy)
            ? (dx > 0 ? 'RIGHT' : 'LEFT')
            : (dy > 0 ? 'DOWN' : 'UP');
        if (dir !== currentDir) {
            currentDir = dir;
            setDirVisual(dir);
            handleDirectionInput(dir);
        }
    };

    joystick.addEventListener('pointerdown', (event) => {
        if (pointerId !== null) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        if (!requireAccount()) return;
        pointerId = event.pointerId;
        joystick.classList.add('active');
        try { joystick.setPointerCapture(pointerId); } catch (err) { }
        updateJoystick(event.clientX, event.clientY);
    });

    window.addEventListener('pointermove', (event) => {
        if (pointerId === null || event.pointerId !== pointerId) return;
        if (event.cancelable) event.preventDefault();
        updateJoystick(event.clientX, event.clientY);
    }, { passive: false });

    const endPointer = (event) => {
        if (pointerId === null || event.pointerId !== pointerId) return;
        resetJoystick();
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
    joystick.addEventListener('lostpointercapture', endPointer);
    window.addEventListener('blur', resetJoystick);
}

function initBoardSwipe() {
    const SWIPE_STEP = 22;
    let swipeId = null;
    let originX = 0;
    let originY = 0;
    let lastDir = null;
    let moved = false;

    const finishSwipe = (event) => {
        if (swipeId === null || event.pointerId !== swipeId) return;
        const wasTap = !moved;
        swipeId = null;
        lastDir = null;
        // Короткий тап по полю запускает движение, когда змейка ждёт старта
        if (wasTap && !mpRoom && isWaitingForStart && !isGameOver && !activeModal) {
            handleDirectionInput(direction);
        }
    };

    canvas.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse') return;
        if (!currentAccount) {
            if (event.cancelable) event.preventDefault();
            requireAccount();
            return;
        }
        if (swipeId !== null || activeModal || isGameOver) return;
        swipeId = event.pointerId;
        originX = event.clientX;
        originY = event.clientY;
        lastDir = null;
        moved = false;
        try { canvas.setPointerCapture(swipeId); } catch (err) { }
    });

    canvas.addEventListener('pointermove', (event) => {
        if (swipeId === null || event.pointerId !== swipeId) return;
        if (event.cancelable) event.preventDefault();
        const dx = event.clientX - originX;
        const dy = event.clientY - originY;
        if (Math.hypot(dx, dy) < SWIPE_STEP) return;
        const dir = Math.abs(dx) >= Math.abs(dy)
            ? (dx > 0 ? 'RIGHT' : 'LEFT')
            : (dy > 0 ? 'DOWN' : 'UP');
        moved = true;
        if (dir !== lastDir) {
            lastDir = dir;
            handleDirectionInput(dir);
        }
        // Двигаем «якорь» за пальцем, чтобы можно было менять направление одним жестом
        originX = event.clientX;
        originY = event.clientY;
    }, { passive: false });

    canvas.addEventListener('pointerup', finishSwipe);
    canvas.addEventListener('pointercancel', finishSwipe);
    canvas.addEventListener('lostpointercapture', finishSwipe);
}

document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('pointerdown', (event) => {
        if (event.target === backdrop) closeModals();
    });
});

initJoystick();
if (isTouchUi) initBoardSwipe();

async function initApp() {
    startGame(true);
    updateDifficultyButtons();
    await restoreSession();
    startGame(true);
    if (!currentAccount) {
        openAuthModal('register');
        setAuthMessage('Сначала зарегистрируйтесь или войдите — без аккаунта играть нельзя.', '');
    }
    requestAnimationFrame(animationFrame);
}

initApp();
