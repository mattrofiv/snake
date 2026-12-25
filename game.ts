// TypeScript-версия игры «Змейка» с аккаунтами и онлайн-таблицей лидеров.
// Компилируется в game.js (см. tsconfig.json).

// ===================== ТИПЫ =====================
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type DifficultyKey = 'easy' | 'medium' | 'hard' | 'extreme';
type LeaderboardTab = DifficultyKey | 'team';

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
    snakeSkin?: string;
    appleSkin?: string;
}

interface AccountRecord {
    name: string;
    salt: string;
    hash: string;
    iter?: number;
    created?: number;
    bests?: Partial<AccountBests>;
    snakeSkin?: string;
    appleSkin?: string;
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

interface TeamLeaderboardEntry {
    k: string;
    n: string;
    w: number;
    t?: number;
}

interface TeamLeaderboardMe {
    rank: number | null;
    wins: number;
    name?: string;
}

type TeamKey = 'red' | 'blue';
type MpRoomState = 'lobby' | 'playing' | 'roundOver' | 'matchOver';
type MpSpeedKey = 'slow' | 'normal' | 'fast' | 'extreme';

interface MpSpeedInfo {
    key: MpSpeedKey;
    label: string;
    tickMs: number;
}

interface MpPlayer {
    id: string;
    name: string;
    team: TeamKey;
    score: number;
    alive: boolean;
    isHost: boolean;
    skin?: string;
}

interface MpRoundResult {
    round: number;
    winner: TeamKey | 'draw';
    red: number;
    blue: number;
    reason: string;
    players: { id: string; name: string; team: TeamKey; score: number; alive: boolean }[];
    matchOver?: boolean;
    matchWinner?: TeamKey | null;
    series?: { red: number; blue: number; draw: number };
}

interface MpRoom {
    code: string;
    state: MpRoomState;
    public: boolean;
    autoStart: boolean;
    hostId: string | null;
    round: number;
    roundWins: { red: number; blue: number; draw: number };
    winsToMatch: number;
    matchWinner: TeamKey | null;
    speed: MpSpeedKey;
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
    skin?: string;
}

interface MpPlayerTick {
    id: string;
    score: number;
    alive: boolean;
}

interface MpTick {
    tick: number;
    tickMs: number;
    speed?: MpSpeedKey;
    grid: number;
    remaining: number;
    teamScores: { red: number; blue: number };
    roundWins: { red: number; blue: number; draw: number };
    winsToMatch?: number;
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

type RarityKey = 'common' | 'uncommon' | 'rare' | 'legendary';

interface RarityInfo {
    label: string;
    plural: string;
}

type SnakePattern =
    | 'classic' | 'scales' | 'bands' | 'stripes' | 'dots' | 'diamonds'
    | 'zigzag' | 'waves' | 'hearts' | 'sparkles' | 'honey' | 'checker'
    | 'crystal' | 'flames' | 'rainbow' | 'lava' | 'void' | 'neon'
    | 'galaxy' | 'ice' | 'storm' | 'aurora' | 'midas' | 'dark' | 'dragon';

interface SnakeSkinDef {
    id: string;
    name: string;
    rarity: RarityKey;
    palette: SnakePalette;
    pattern: SnakePattern;
    accent: string;
    accent2?: string;
    glow?: string;
    eye?: string;
    animated?: boolean;
}

type ApplePattern =
    | 'classic' | 'stripes' | 'dots' | 'candy' | 'honey' | 'plaid' | 'rings'
    | 'frost' | 'scales' | 'swirl' | 'rainbow' | 'galaxy' | 'stars' | 'hearts'
    | 'moon' | 'lightning' | 'pixel' | 'crystal' | 'neon' | 'flame'
    | 'volcano' | 'holo' | 'aurora';

interface AppleSkinDef {
    id: string;
    name: string;
    rarity: RarityKey;
    light: string;
    main: string;
    dark: string;
    deep: string;
    outline: string;
    accent: string;
    accent2?: string;
    stem: string;
    leafA: string;
    leafB: string;
    leafC: string;
    leafOutline: string;
    leafVein: string;
    pattern: ApplePattern;
    glow?: string;
    sparkle?: boolean;
    animated?: boolean;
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
let ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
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
const mpRedWinsHud = document.getElementById('mpRedWinsHud') as HTMLElement;
const mpBlueWinsHud = document.getElementById('mpBlueWinsHud') as HTMLElement;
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
const mpRoomSpeedPick = document.getElementById('mpRoomSpeedPick') as HTMLElement;
const mpRoomSpeedNote = document.getElementById('mpRoomSpeedNote') as HTMLElement;
const skinsGrid = document.getElementById('skinsGrid') as HTMLElement;
const skinsMessage = document.getElementById('skinsMessage') as HTMLElement;
const skinSnakePreview = document.getElementById('skinSnakePreview') as HTMLCanvasElement;
const skinApplePreview = document.getElementById('skinApplePreview') as HTMLCanvasElement;
const skinSnakeName = document.getElementById('skinSnakeName') as HTMLElement;
const skinAppleName = document.getElementById('skinAppleName') as HTMLElement;
const skinSnakeRarity = document.getElementById('skinSnakeRarity') as HTMLElement;
const skinAppleRarity = document.getElementById('skinAppleRarity') as HTMLElement;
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
let lbDifficulty: DifficultyKey = (() => {
    try {
        const saved = localStorage.getItem('snakeLbDiff');
        if (saved && saved in DIFFICULTIES) return saved as DifficultyKey;
    } catch (err) { }
    return 'easy';
})();
let lbMode: 'regular' | 'team' = (() => {
    try {
        const saved = localStorage.getItem('snakeLbMode');
        if (saved === 'team' || saved === 'regular') return saved;
    } catch (err) { }
    return 'regular';
})();
let lbRequestSeq = 0;
let resetJoystickFn: (() => void) | null = null;
const publicEntries = new Set<string>();
const leaderboardCache: Partial<Record<DifficultyKey, ScoreEntry[]>> = {};
const teamLeaderboardCache: Partial<Record<DifficultyKey, TeamLeaderboardEntry[]>> = {};
const teamLeaderboardMeCache: Partial<Record<DifficultyKey, TeamLeaderboardMe | null>> = {};
let pendingInviteRoom = '';
const textEncoder = new TextEncoder();

// ===================== КОМАНДНЫЙ ОНЛАЙН-РЕЖИМ =====================
const MP_WS_URL = 'wss://snake-multiplayer.mattrofivsnake.workers.dev/ws';
const MP_API_URL = 'https://snake-multiplayer.mattrofivsnake.workers.dev';
const MP_MATCH_WINS = 5;
const MP_SPEEDS: Record<MpSpeedKey, MpSpeedInfo> = {
    slow: { key: 'slow', label: 'Медленно', tickMs: 190 },
    normal: { key: 'normal', label: 'Обычно', tickMs: 140 },
    fast: { key: 'fast', label: 'Быстро', tickMs: 90 },
    extreme: { key: 'extreme', label: 'Экстремально', tickMs: 60 }
};
const MP_SPEED_ORDER: MpSpeedKey[] = ['slow', 'normal', 'fast', 'extreme'];
function normalizeMpSpeed(raw: unknown): MpSpeedKey {
    const value = String(raw || '').toLowerCase();
    return value === 'slow' || value === 'fast' || value === 'normal' || value === 'extreme' ? value : 'normal';
}
function mpSpeedLabel(speed: unknown, lowercase = false): string {
    const label = MP_SPEEDS[normalizeMpSpeed(speed)].label;
    return lowercase ? label.toLowerCase() : label;
}
let mpSpeedChoice: MpSpeedKey = (() => {
    try { return normalizeMpSpeed(localStorage.getItem('snakeMpSpeed')); } catch (err) { return 'normal'; }
})();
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
            created: currentAccount.created || null,
            snakeSkin: normalizeSnakeSkinId(currentAccount.snakeSkin),
            appleSkin: normalizeAppleSkinId(currentAccount.appleSkin)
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
    const prevAccountId = currentAccount ? currentAccount.id : null;
    currentAccount = account;
    const nextAccountId = account ? account.id : null;
    const skinsPending = skinSaveDirty || skinSaveInFlight || skinSaveTimer !== null;
    if (!skinsPending || nextAccountId !== prevAccountId) applySkinsFromAccount();
    updateAccountButton();
    updateStartHint();
    refreshRecordDisplay();
    if (activeModal === 'profileModal') {
        if (currentAccount) renderProfile(); else closeModals();
    }
    if (activeModal === 'skinsModal' && !currentAccount) closeModals();
    if (prevAccountId !== nextAccountId) {
        for (const key of Object.keys(teamLeaderboardCache) as DifficultyKey[]) delete teamLeaderboardCache[key];
        for (const key of Object.keys(teamLeaderboardMeCache) as DifficultyKey[]) delete teamLeaderboardMeCache[key];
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
        created: cached.created || null,
        snakeSkin: normalizeSnakeSkinId(cached.snakeSkin),
        appleSkin: normalizeAppleSkinId(cached.appleSkin)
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
            created: record.created || cached.created || null,
            snakeSkin: normalizeSnakeSkinId(record.snakeSkin),
            appleSkin: normalizeAppleSkinId(record.appleSkin)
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
        created: record.created || null,
        snakeSkin: normalizeSnakeSkinId(record.snakeSkin),
        appleSkin: normalizeAppleSkinId(record.appleSkin)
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
    if (pendingInviteRoom) {
        const invited = pendingInviteRoom;
        pendingInviteRoom = '';
        if (mpRoomCode) mpRoomCode.value = invited;
        openMultiplayer();
        setTimeout(() => joinMpRoom(), 0);
    }
}

function logout() {
    const wasName = currentAccount ? currentAccount.name : '';
    pendingInviteRoom = '';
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
                bests: emptyBests(),
                snakeSkin: DEFAULT_SNAKE_SKIN_ID,
                appleSkin: DEFAULT_APPLE_SKIN_ID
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
            created: record.created || currentAccount.created || null,
            snakeSkin: normalizeSnakeSkinId(record.snakeSkin),
            appleSkin: normalizeAppleSkinId(record.appleSkin)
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
            bests,
            snakeSkin: normalizeSnakeSkinId(record.snakeSkin),
            appleSkin: normalizeAppleSkinId(record.appleSkin)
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
            created: updatedRecord.created,
            snakeSkin: updatedRecord.snakeSkin,
            appleSkin: updatedRecord.appleSkin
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
function saveLbPrefs(): void {
    try {
        localStorage.setItem('snakeLbMode', lbMode);
        localStorage.setItem('snakeLbDiff', lbDifficulty);
    } catch (err) { }
}

function openLeaderboard(diff?: string) {
    if (diff === 'team') {
        lbMode = 'team';
    } else if (typeof diff === 'string' && diff in DIFFICULTIES) {
        lbDifficulty = diff as DifficultyKey;
    }
    saveLbPrefs();
    showModal('leaderboardModal');
    updateLbModeTabs();
    updateLbDiffTabs();
    if (lbMode === 'team') loadTeamLeaderboard(lbDifficulty);
    else loadLeaderboard(lbDifficulty);
}

function selectLeaderboard(diff: string) {
    if (diff === 'team') {
        lbMode = 'team';
    } else if (diff in DIFFICULTIES) {
        lbDifficulty = diff as DifficultyKey;
    } else {
        return;
    }
    saveLbPrefs();
    updateLbModeTabs();
    updateLbDiffTabs();
    if (lbMode === 'team') loadTeamLeaderboard(lbDifficulty);
    else loadLeaderboard(lbDifficulty);
}

function refreshLeaderboard() {
    if (lbMode === 'team') loadTeamLeaderboard(lbDifficulty);
    else loadLeaderboard(lbDifficulty);
}

function setLeaderboardMode(mode: 'regular' | 'team') {
    if (lbMode === mode) return;
    lbMode = mode;
    saveLbPrefs();
    updateLbModeTabs();
    updateLbDiffTabs();
    refreshLeaderboard();
}

function updateLbModeTabs() {
    document.querySelectorAll<HTMLElement>('.lb-mode-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.mode === lbMode);
    });
}

function updateLbDiffTabs() {
    document.querySelectorAll<HTMLElement>('.lb-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.diff === lbDifficulty);
    });
}

async function loadLeaderboard(diff: DifficultyKey) {
    const seq = ++lbRequestSeq;
    lbDifficulty = diff;
    updateLbDiffTabs();
    if (lbJsonLink) lbJsonLink.href = `${API_BASE}/lb/${diff}`;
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
    updateLbDiffTabs();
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

function validTeamLeaderboardEntry(entry: unknown): entry is TeamLeaderboardEntry {
    if (!entry || typeof entry !== 'object') return false;
    const e = entry as Record<string, unknown>;
    return typeof e.k === 'string' && e.k.length > 0
        && typeof e.n === 'string' && e.n.length > 0
        && typeof e.w === 'number' && Number.isFinite(e.w) && e.w > 0;
}

async function loadTeamLeaderboard(difficulty: DifficultyKey): Promise<void> {
    const seq = ++lbRequestSeq;
    lbDifficulty = difficulty;
    updateLbDiffTabs();
    lbList.innerHTML = '<div class="lb-empty">Загружаем таблицу команд…</div>';
    lbStatus.textContent = '';
    if (lbJsonLink) lbJsonLink.href = `${MP_API_URL}/team-leaderboard?difficulty=${encodeURIComponent(difficulty)}`;
    const playerId = currentAccount ? currentAccount.id : '';
    const url = `${MP_API_URL}/team-leaderboard?_=${Date.now()}&difficulty=${encodeURIComponent(difficulty)}${playerId ? `&player=${encodeURIComponent(playerId)}` : ''}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Сервер команд временно недоступен. Попробуйте ещё раз.');
        const data = await response.json();
        if (seq !== lbRequestSeq) return;
        const entries: TeamLeaderboardEntry[] = (data && Array.isArray(data.entries) ? data.entries : [])
            .filter(validTeamLeaderboardEntry)
            .sort((a, b) => b.w - a.w || (a.t || 0) - (b.t || 0))
            .slice(0, LB_MAX);
        const meData = data && data.me && typeof data.me === 'object' ? data.me as Record<string, unknown> : null;
        const me: TeamLeaderboardMe | null = meData ? {
            rank: typeof meData.rank === 'number' && Number.isFinite(meData.rank) && meData.rank > 0 ? Math.floor(meData.rank) : null,
            wins: typeof meData.wins === 'number' && Number.isFinite(meData.wins) && meData.wins > 0 ? Math.floor(meData.wins) : 0,
            name: typeof meData.name === 'string' ? meData.name : ''
        } : null;
        teamLeaderboardCache[difficulty] = entries;
        teamLeaderboardMeCache[difficulty] = me;
        renderTeamLeaderboard(entries, me);
    } catch (err: any) {
        if (seq !== lbRequestSeq) return;
        const cached = teamLeaderboardCache[difficulty];
        if (cached) {
            renderTeamLeaderboard(cached, teamLeaderboardMeCache[difficulty] || null);
            lbStatus.textContent = 'Не удалось обновить — показаны последние загруженные данные';
        } else {
            const reason = err && err.name === 'AbortError'
                ? 'Сервер не отвечает. Попробуйте ещё раз.'
                : (err && err.message ? err.message : 'Ошибка сети');
            lbList.innerHTML = `<div class="lb-empty">Не удалось загрузить таблицу команд.<br><small>${escapeHtml(reason)}</small></div>`;
            lbStatus.textContent = '';
        }
    } finally {
        clearTimeout(timer);
    }
}

function renderTeamLeaderboard(entries: TeamLeaderboardEntry[], me: TeamLeaderboardMe | null) {
    const clean = (Array.isArray(entries) ? entries : [])
        .filter(validTeamLeaderboardEntry)
        .sort((a, b) => b.w - a.w || (a.t || 0) - (b.t || 0))
        .slice(0, LB_MAX);

    if (!clean.length) {
        lbList.innerHTML = '<div class="lb-empty">Пока нет командных побед.<br>Соберите команду и выиграйте матч до 5 побед! 🏆</div>';
    } else {
        lbList.innerHTML = clean.map((entry, index) => {
            const rank = index + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank);
            const isMe = currentAccount && entry.k === currentAccount.id;
            const date = entry.t
                ? new Date(entry.t).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
                : '';
            return `<div class="lb-row${isMe ? ' me' : ''}">
                <span class="lb-rank">${medal}</span>
                <span class="lb-name">${escapeHtml(entry.n)}${isMe ? ' <em>вы</em>' : ''}</span>
                <span class="lb-score lb-score-team">${entry.w} 🏆</span>
                <span class="lb-date">${date}</span>
            </div>`;
        }).join('');
    }

    if (currentAccount) {
        const topIndex = clean.findIndex(entry => entry.k === currentAccount.id);
        const myWins = me && me.wins > 0 ? me.wins : (topIndex >= 0 ? clean[topIndex].w : 0);
        if (myWins > 0) {
            const rank = me && me.rank ? me.rank : (topIndex >= 0 ? topIndex + 1 : null);
            lbStatus.textContent = `${rank ? `Ваше место: ${rank} · ` : ''}ваших командных побед: ${myWins}`;
        } else {
            lbStatus.textContent = 'У вас пока нет командных побед — выиграйте матч до 5 побед!';
        }
    } else {
        lbStatus.textContent = 'Войдите в аккаунт, чтобы попасть в таблицу команд';
    }
    if (lbJsonLink) lbJsonLink.href = `${MP_API_URL}/team-leaderboard?difficulty=${encodeURIComponent(lbDifficulty)}`;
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

// ===================== СКИНЫ =====================
const RARITIES: Record<RarityKey, RarityInfo> = {
    common: { label: 'Обычный', plural: 'Обычные' },
    uncommon: { label: 'Необычный', plural: 'Необычные' },
    rare: { label: 'Редкий', plural: 'Редкие' },
    legendary: { label: 'Легендарный', plural: 'Легендарные' }
};
const RARITY_ORDER: RarityKey[] = ['common', 'uncommon', 'rare', 'legendary'];
const SKIN_TABS: { key: 'snake' | 'apple'; label: string }[] = [
    { key: 'snake', label: '🐍 Змейки' },
    { key: 'apple', label: '🍎 Яблоки' }
];

const SNAKE_SKINS: SnakeSkinDef[] = [
    // ---------- Обычные (20) ----------
    { id: 'snake-01', name: 'Сапфир', rarity: 'common', pattern: 'classic', accent: '#bfdbfe',
      palette: { top: '#60a5fa', mid: '#3b82f6', bottom: '#2563eb', outline: '#1e40af', highlight: '#bfdbfe' } },
    { id: 'snake-02', name: 'Изумруд', rarity: 'common', pattern: 'classic', accent: '#a7f3d0',
      palette: { top: '#6ee7b7', mid: '#10b981', bottom: '#047857', outline: '#064e3b', highlight: '#d1fae5' } },
    { id: 'snake-03', name: 'Апельсин', rarity: 'common', pattern: 'bands', accent: '#ffe4c4',
      palette: { top: '#fdba74', mid: '#f97316', bottom: '#c2410c', outline: '#7c2d12', highlight: '#ffedd5' } },
    { id: 'snake-04', name: 'Лимон', rarity: 'common', pattern: 'dots', accent: '#fffbeb',
      palette: { top: '#fef08a', mid: '#facc15', bottom: '#ca8a04', outline: '#713f12', highlight: '#fefce8' } },
    { id: 'snake-05', name: 'Вишня', rarity: 'common', pattern: 'stripes', accent: '#fecdd3',
      palette: { top: '#fb7185', mid: '#e11d48', bottom: '#9f1239', outline: '#4c0519', highlight: '#ffe4e6' } },
    { id: 'snake-06', name: 'Лаванда', rarity: 'common', pattern: 'classic', accent: '#e9d5ff',
      palette: { top: '#d8b4fe', mid: '#a855f7', bottom: '#7e22ce', outline: '#3b0764', highlight: '#f3e8ff' } },
    { id: 'snake-07', name: 'Бирюза', rarity: 'common', pattern: 'dots', accent: '#a5f3fc',
      palette: { top: '#67e8f9', mid: '#06b6d4', bottom: '#0e7490', outline: '#164e63', highlight: '#cffafe' } },
    { id: 'snake-08', name: 'Коралл', rarity: 'common', pattern: 'stripes', accent: '#fff1f2',
      palette: { top: '#fda4af', mid: '#fb7185', bottom: '#be123c', outline: '#881337', highlight: '#ffe4e6' } },
    { id: 'snake-09', name: 'Мята', rarity: 'common', pattern: 'dots', accent: '#ffffff',
      palette: { top: '#a7f3d0', mid: '#34d399', bottom: '#059669', outline: '#064e3b', highlight: '#ecfdf5' } },
    { id: 'snake-10', name: 'Шоколад', rarity: 'common', pattern: 'bands', accent: '#ddb892',
      palette: { top: '#b08968', mid: '#7f5539', bottom: '#4a2c1a', outline: '#2b160c', highlight: '#e6ccb2' } },
    { id: 'snake-11', name: 'Графит', rarity: 'common', pattern: 'classic', accent: '#d1d5db',
      palette: { top: '#9ca3af', mid: '#4b5563', bottom: '#1f2937', outline: '#030712', highlight: '#e5e7eb' } },
    { id: 'snake-12', name: 'Роза', rarity: 'common', pattern: 'dots', accent: '#ffe4f1',
      palette: { top: '#fbcfe8', mid: '#ec4899', bottom: '#be185d', outline: '#831843', highlight: '#fdf2f8' } },
    { id: 'snake-13', name: 'Олива', rarity: 'common', pattern: 'stripes', accent: '#d9f99d',
      palette: { top: '#bef264', mid: '#84a92c', bottom: '#4d7c0f', outline: '#293c0a', highlight: '#ecfccb' } },
    { id: 'snake-14', name: 'Индиго', rarity: 'common', pattern: 'classic', accent: '#c7d2fe',
      palette: { top: '#a5b4fc', mid: '#6366f1', bottom: '#3730a3', outline: '#1e1b4b', highlight: '#e0e7ff' } },
    { id: 'snake-15', name: 'Небо', rarity: 'common', pattern: 'classic', accent: '#e0f2fe',
      palette: { top: '#bae6fd', mid: '#38bdf8', bottom: '#0284c7', outline: '#0c4a6e', highlight: '#f0f9ff' } },
    { id: 'snake-16', name: 'Песок', rarity: 'common', pattern: 'bands', accent: '#f5deb3',
      palette: { top: '#fde68a', mid: '#d9a55b', bottom: '#a16207', outline: '#5c3a0a', highlight: '#fef3c7' } },
    { id: 'snake-17', name: 'Слива', rarity: 'common', pattern: 'stripes', accent: '#f5d0fe',
      palette: { top: '#e9a6f5', mid: '#c026d3', bottom: '#86198f', outline: '#4a044e', highlight: '#fae8ff' } },
    { id: 'snake-18', name: 'Лайм', rarity: 'common', pattern: 'dots', accent: '#ffffff',
      palette: { top: '#d9f99d', mid: '#a3e635', bottom: '#65a30d', outline: '#365314', highlight: '#f7fee7' } },
    { id: 'snake-19', name: 'Сталь', rarity: 'common', pattern: 'bands', accent: '#94a3b8',
      palette: { top: '#cbd5e1', mid: '#64748b', bottom: '#334155', outline: '#0f172a', highlight: '#f1f5f9' } },
    { id: 'snake-20', name: 'Терракота', rarity: 'common', pattern: 'classic', accent: '#ffedd5',
      palette: { top: '#fdba74', mid: '#c2683f', bottom: '#8a3b22', outline: '#431407', highlight: '#fed7aa' } },

    // ---------- Необычные (15) ----------
    { id: 'snake-21', name: 'Неоновая мята', rarity: 'uncommon', pattern: 'neon', accent: '#a7ffeb', accent2: '#34d399', glow: '#2dd4bf',
      palette: { top: '#5eead4', mid: '#14b8a6', bottom: '#0f766e', outline: '#042f2e', highlight: '#ccfbf1' } },
    { id: 'snake-22', name: 'Электрик', rarity: 'uncommon', pattern: 'zigzag', accent: '#fde047', accent2: '#ffffff', glow: '#60a5fa',
      palette: { top: '#93c5fd', mid: '#3b82f6', bottom: '#1d4ed8', outline: '#172554', highlight: '#dbeafe' } },
    { id: 'snake-23', name: 'Лесной мох', rarity: 'uncommon', pattern: 'waves', accent: '#84a98c', accent2: '#dad7cd',
      palette: { top: '#a3b18a', mid: '#588157', bottom: '#344e41', outline: '#1a2a22', highlight: '#dbe5cf' } },
    { id: 'snake-24', name: 'Океан', rarity: 'uncommon', pattern: 'waves', accent: '#bae6fd', accent2: '#38bdf8', glow: '#38bdf8',
      palette: { top: '#7dd3fc', mid: '#0ea5e9', bottom: '#075985', outline: '#082f49', highlight: '#e0f2fe' } },
    { id: 'snake-25', name: 'Закат', rarity: 'uncommon', pattern: 'bands', accent: '#fef3c7', accent2: '#f472b6', glow: '#fb923c',
      palette: { top: '#fde68a', mid: '#fb923c', bottom: '#db2777', outline: '#701a3e', highlight: '#fff7ed' } },
    { id: 'snake-26', name: 'Сакура', rarity: 'uncommon', pattern: 'hearts', accent: '#fff1f7', accent2: '#f9a8d4', glow: '#f9a8d4',
      palette: { top: '#fbcfe8', mid: '#f472b6', bottom: '#be185d', outline: '#831843', highlight: '#fdf2f8' } },
    { id: 'snake-27', name: 'Ночное небо', rarity: 'uncommon', pattern: 'sparkles', accent: '#fef9c3', accent2: '#c4b5fd', glow: '#818cf8',
      palette: { top: '#818cf8', mid: '#312e81', bottom: '#1e1b4b', outline: '#0b1026', highlight: '#e0e7ff' } },
    { id: 'snake-28', name: 'Пепел', rarity: 'uncommon', pattern: 'zigzag', accent: '#f97316', accent2: '#fdba74', glow: '#f97316',
      palette: { top: '#d6d3d1', mid: '#78716c', bottom: '#3f3f46', outline: '#18181b', highlight: '#f5f5f4' } },
    { id: 'snake-29', name: 'Медовый', rarity: 'uncommon', pattern: 'honey', accent: '#fef3c7', accent2: '#d97706', glow: '#fbbf24',
      palette: { top: '#fde68a', mid: '#f59e0b', bottom: '#b45309', outline: '#78350f', highlight: '#fffbeb' } },
    { id: 'snake-30', name: 'Арбуз', rarity: 'uncommon', pattern: 'stripes', accent: '#166534', accent2: '#fb7185', glow: '#4ade80',
      palette: { top: '#86efac', mid: '#22c55e', bottom: '#15803d', outline: '#14532d', highlight: '#dcfce7' } },
    { id: 'snake-31', name: 'Кобальт', rarity: 'uncommon', pattern: 'checker', accent: '#bfdbfe', accent2: '#1d4ed8', glow: '#3b82f6',
      palette: { top: '#93c5fd', mid: '#2563eb', bottom: '#1e3a8a', outline: '#0f1f5c', highlight: '#dbeafe' } },
    { id: 'snake-32', name: 'Фуксия', rarity: 'uncommon', pattern: 'zigzag', accent: '#fdf4ff', accent2: '#f472b6', glow: '#e879f9',
      palette: { top: '#f0abfc', mid: '#d946ef', bottom: '#a21caf', outline: '#4a044e', highlight: '#fae8ff' } },
    { id: 'snake-33', name: 'Тропикана', rarity: 'uncommon', pattern: 'diamonds', accent: '#fde047', accent2: '#f472b6', glow: '#2dd4bf',
      palette: { top: '#5eead4', mid: '#14b8a6', bottom: '#0f766e', outline: '#134e4a', highlight: '#fef9c3' } },
    { id: 'snake-34', name: 'Ржавчина', rarity: 'uncommon', pattern: 'scales', accent: '#fed7aa', accent2: '#7c2d12', glow: '#f97316',
      palette: { top: '#fdba74', mid: '#b45309', bottom: '#7c2d12', outline: '#3b1206', highlight: '#ffedd5' } },
    { id: 'snake-35', name: 'Мороз', rarity: 'uncommon', pattern: 'crystal', accent: '#ffffff', accent2: '#bae6fd', glow: '#bae6fd', eye: '#e0f2fe',
      palette: { top: '#e0f2fe', mid: '#7dd3fc', bottom: '#3b82f6', outline: '#1e3a8a', highlight: '#ffffff' } },

    // ---------- Редкие (10) ----------
    { id: 'snake-36', name: 'Млечный путь', rarity: 'rare', pattern: 'galaxy', accent: '#fef08a', accent2: '#f0abfc', glow: '#8b5cf6', eye: '#fef9c3', animated: true,
      palette: { top: '#c4b5fd', mid: '#6d28d9', bottom: '#1e1b4b', outline: '#0b0820', highlight: '#ede9fe' } },
    { id: 'snake-37', name: 'Пламя', rarity: 'rare', pattern: 'flames', accent: '#fef08a', accent2: '#fb923c', glow: '#f97316', animated: true,
      palette: { top: '#fde047', mid: '#f97316', bottom: '#b91c1c', outline: '#450a0a', highlight: '#fff7ed' } },
    { id: 'snake-38', name: 'Радуга', rarity: 'rare', pattern: 'rainbow', accent: '#ffffff', accent2: '#fde047', glow: '#e879f9', animated: true,
      palette: { top: '#fca5a5', mid: '#a78bfa', bottom: '#38bdf8', outline: '#312e81', highlight: '#ffffff' } },
    { id: 'snake-39', name: 'Самоцвет', rarity: 'rare', pattern: 'crystal', accent: '#fde047', accent2: '#f0abfc', glow: '#34d399', animated: true,
      palette: { top: '#6ee7b7', mid: '#059669', bottom: '#065f46', outline: '#022c22', highlight: '#d1fae5' } },
    { id: 'snake-40', name: 'Неон-панк', rarity: 'rare', pattern: 'neon', accent: '#22d3ee', accent2: '#f472b6', glow: '#e879f9', eye: '#f0abfc', animated: true,
      palette: { top: '#67e8f9', mid: '#ec4899', bottom: '#7e22ce', outline: '#1a0626', highlight: '#f0abfc' } },
    { id: 'snake-41', name: 'Золотой дракон', rarity: 'rare', pattern: 'scales', accent: '#fffbeb', accent2: '#b45309', glow: '#facc15', eye: '#fef3c7', animated: true,
      palette: { top: '#fef08a', mid: '#eab308', bottom: '#a16207', outline: '#422006', highlight: '#fffde7' } },
    { id: 'snake-42', name: 'Вулкан', rarity: 'rare', pattern: 'lava', accent: '#fb923c', accent2: '#fef08a', glow: '#f97316', animated: true,
      palette: { top: '#9ca3af', mid: '#4b5563', bottom: '#1f2937', outline: '#0a0a0a', highlight: '#fdba74' } },
    { id: 'snake-43', name: 'Ледяной кристалл', rarity: 'rare', pattern: 'ice', accent: '#e0f2fe', accent2: '#7dd3fc', glow: '#a5f3fc', eye: '#e0f2fe', animated: true,
      palette: { top: '#ffffff', mid: '#a5f3fc', bottom: '#0ea5e9', outline: '#0c4a6e', highlight: '#ffffff' } },
    { id: 'snake-44', name: 'Гроза', rarity: 'rare', pattern: 'storm', accent: '#fef08a', accent2: '#ffffff', glow: '#a78bfa', animated: true,
      palette: { top: '#c4b5fd', mid: '#4c1d95', bottom: '#1e1b4b', outline: '#090614', highlight: '#ede9fe' } },
    { id: 'snake-45', name: 'Феникс', rarity: 'rare', pattern: 'flames', accent: '#fde047', accent2: '#fb7185', glow: '#f43f5e', animated: true,
      palette: { top: '#fda4af', mid: '#e11d48', bottom: '#7f1d1d', outline: '#3b0404', highlight: '#fde68a' } },

    // ---------- Легендарные (5) ----------
    { id: 'snake-46', name: 'Галактический змей', rarity: 'legendary', pattern: 'void', accent: '#fef08a', accent2: '#f0abfc', glow: '#a855f7', eye: '#fef9c3', animated: true,
      palette: { top: '#a5b4fc', mid: '#7c3aed', bottom: '#1e1b4b', outline: '#08061a', highlight: '#f5f3ff' } },
    { id: 'snake-47', name: 'Золотой Мидас', rarity: 'legendary', pattern: 'midas', accent: '#fffde7', accent2: '#f59e0b', glow: '#fde047', eye: '#fffbeb', animated: true,
      palette: { top: '#fff7c2', mid: '#facc15', bottom: '#a16207', outline: '#3b2604', highlight: '#ffffff' } },
    { id: 'snake-48', name: 'Полярное сияние', rarity: 'legendary', pattern: 'aurora', accent: '#a7f3d0', accent2: '#f0abfc', glow: '#5eead4', eye: '#ecfeff', animated: true,
      palette: { top: '#86efac', mid: '#22d3ee', bottom: '#6366f1', outline: '#1e1b4b', highlight: '#ffffff' } },
    { id: 'snake-49', name: 'Тёмная материя', rarity: 'legendary', pattern: 'dark', accent: '#f472b6', accent2: '#a78bfa', glow: '#d946ef', eye: '#f0abfc', animated: true,
      palette: { top: '#6b21a8', mid: '#1f1035', bottom: '#05020c', outline: '#000000', highlight: '#e879f9' } },
    { id: 'snake-50', name: 'Небесный дракон', rarity: 'legendary', pattern: 'dragon', accent: '#fde68a', accent2: '#93c5fd', glow: '#e0f2fe', eye: '#fffbeb', animated: true,
      palette: { top: '#ffffff', mid: '#bae6fd', bottom: '#6366f1', outline: '#1e3a8a', highlight: '#ffffff' } }
];

const APPLE_SKINS: AppleSkinDef[] = [
    // ---------- Обычные (20) ----------
    { id: 'apple-01', name: 'Классика', rarity: 'common', pattern: 'classic', accent: '#ffb38f', accent2: '#ffe0b2',
      light: '#ff8a5c', main: '#f44336', dark: '#c62828', deep: '#5a0a0a', outline: '#410808',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-02', name: 'Антоновка', rarity: 'common', pattern: 'stripes', accent: '#ecfccb', accent2: '#bef264',
      light: '#ecfccb', main: '#84cc16', dark: '#4d7c0f', deep: '#1a2e05', outline: '#14210a',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-03', name: 'Жёлтое', rarity: 'common', pattern: 'stripes', accent: '#fffbeb', accent2: '#fde68a',
      light: '#fef9c3', main: '#facc15', dark: '#ca8a04', deep: '#713f12', outline: '#422006',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-04', name: 'Румяное', rarity: 'common', pattern: 'stripes', accent: '#fecaca', accent2: '#fef3c7',
      light: '#fde68a', main: '#f97316', dark: '#dc2626', deep: '#7f1d1d', outline: '#3f0d0d',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-05', name: 'Розовое', rarity: 'common', pattern: 'dots', accent: '#ffffff', accent2: '#fdf2f8',
      light: '#fce7f3', main: '#f472b6', dark: '#be185d', deep: '#831843', outline: '#500724',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-06', name: 'Сливовое', rarity: 'common', pattern: 'classic', accent: '#f3e8ff', accent2: '#c084fc',
      light: '#e9d5ff', main: '#9333ea', dark: '#581c87', deep: '#2e1065', outline: '#1e0b3c',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-07', name: 'Вишнёвое', rarity: 'common', pattern: 'dots', accent: '#ffe4e6', accent2: '#fda4af',
      light: '#fecdd3', main: '#be123c', dark: '#7f1d1d', deep: '#3b0404', outline: '#240202',
      stem: '#4a2c1a', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-08', name: 'Персиковое', rarity: 'common', pattern: 'classic', accent: '#fff7ed', accent2: '#fdba74',
      light: '#ffe4d6', main: '#fb923c', dark: '#ea580c', deep: '#7c2d12', outline: '#431407',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-09', name: 'Карамельное', rarity: 'common', pattern: 'stripes', accent: '#fef3c7', accent2: '#fbbf24',
      light: '#fde68a', main: '#d97706', dark: '#92400e', deep: '#451a03', outline: '#2a1002',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-10', name: 'Шоколадное', rarity: 'common', pattern: 'stripes', accent: '#f5deb3', accent2: '#c08552',
      light: '#d3a777', main: '#8b5a2b', dark: '#5a3418', deep: '#2a1608', outline: '#170b03',
      stem: '#3b2312', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-11', name: 'Коричное', rarity: 'common', pattern: 'rings', accent: '#fde68a', accent2: '#f59e0b',
      light: '#f5cba7', main: '#b45309', dark: '#78350f', deep: '#3b1a05', outline: '#230f02',
      stem: '#4a2c1a', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-12', name: 'Медовое', rarity: 'common', pattern: 'classic', accent: '#fffbeb', accent2: '#d97706',
      light: '#fef9c3', main: '#eab308', dark: '#a16207', deep: '#422006', outline: '#2a1403',
      stem: '#5a3418', leafA: '#ca8a04', leafB: '#fde047', leafC: '#a16207', leafOutline: '#713f12', leafVein: '#fef9c3' },
    { id: 'apple-13', name: 'Ледяное', rarity: 'common', pattern: 'classic', accent: '#ffffff', accent2: '#bae6fd',
      light: '#f0f9ff', main: '#7dd3fc', dark: '#0284c7', deep: '#0c4a6e', outline: '#082f49',
      stem: '#64748b', leafA: '#38bdf8', leafB: '#bae6fd', leafC: '#0369a1', leafOutline: '#0c4a6e', leafVein: '#f0f9ff' },
    { id: 'apple-14', name: 'Снежное', rarity: 'common', pattern: 'classic', accent: '#ffffff', accent2: '#e2e8f0',
      light: '#ffffff', main: '#e2e8f0', dark: '#94a3b8', deep: '#475569', outline: '#1e293b',
      stem: '#64748b', leafA: '#94a3b8', leafB: '#e2e8f0', leafC: '#475569', leafOutline: '#334155', leafVein: '#ffffff' },
    { id: 'apple-15', name: 'Мятное', rarity: 'common', pattern: 'classic', accent: '#ecfdf5', accent2: '#6ee7b7',
      light: '#d1fae5', main: '#6ee7b7', dark: '#059669', deep: '#064e3b', outline: '#022c22',
      stem: '#065f46', leafA: '#059669', leafB: '#6ee7b7', leafC: '#047857', leafOutline: '#064e3b', leafVein: '#ecfdf5' },
    { id: 'apple-16', name: 'Лаймовое', rarity: 'common', pattern: 'stripes', accent: '#f7fee7', accent2: '#d9f99d',
      light: '#ecfccb', main: '#a3e635', dark: '#4d7c0f', deep: '#1a2e05', outline: '#0f1f03',
      stem: '#3f6212', leafA: '#4d7c0f', leafB: '#a3e635', leafC: '#365314', leafOutline: '#1a2e05', leafVein: '#ecfccb' },
    { id: 'apple-17', name: 'Арбузное', rarity: 'common', pattern: 'stripes', accent: '#14532d', accent2: '#4ade80',
      light: '#bbf7d0', main: '#22c55e', dark: '#15803d', deep: '#052e16', outline: '#052e16',
      stem: '#14532d', leafA: '#15803d', leafB: '#4ade80', leafC: '#166534', leafOutline: '#052e16', leafVein: '#dcfce7' },
    { id: 'apple-18', name: 'Дынное', rarity: 'common', pattern: 'classic', accent: '#fb923c', accent2: '#fef9c3',
      light: '#fef9c3', main: '#fde047', dark: '#eab308', deep: '#854d0e', outline: '#422006',
      stem: '#a16207', leafA: '#65a30d', leafB: '#bef264', leafC: '#3f6212', leafOutline: '#1a2e05', leafVein: '#ecfccb' },
    { id: 'apple-19', name: 'Кокосовое', rarity: 'common', pattern: 'dots', accent: '#ffffff', accent2: '#b08968',
      light: '#faf6ee', main: '#d6c7a1', dark: '#8d7b5a', deep: '#3f3424', outline: '#231c12',
      stem: '#5a3418', leafA: '#2e7d32', leafB: '#66bb6a', leafC: '#1b5e20', leafOutline: '#0f3c14', leafVein: '#cdf0b9' },
    { id: 'apple-20', name: 'Земляничное', rarity: 'common', pattern: 'dots', accent: '#fef08a', accent2: '#ffffff',
      light: '#fecdd3', main: '#ef4444', dark: '#b91c1c', deep: '#450a0a', outline: '#2a0505',
      stem: '#5a3418', leafA: '#16a34a', leafB: '#86efac', leafC: '#15803d', leafOutline: '#14532d', leafVein: '#dcfce7' },

    // ---------- Необычные (15) ----------
    { id: 'apple-21', name: 'Изумрудное', rarity: 'uncommon', pattern: 'crystal', accent: '#d1fae5', accent2: '#34d399',
      light: '#a7f3d0', main: '#10b981', dark: '#047857', deep: '#022c22', outline: '#011a14',
      stem: '#065f46', leafA: '#047857', leafB: '#6ee7b7', leafC: '#065f46', leafOutline: '#022c22', leafVein: '#d1fae5' },
    { id: 'apple-22', name: 'Сапфировое', rarity: 'uncommon', pattern: 'crystal', accent: '#dbeafe', accent2: '#60a5fa',
      light: '#bfdbfe', main: '#2563eb', dark: '#1e3a8a', deep: '#0f172a', outline: '#080e24',
      stem: '#1e3a8a', leafA: '#3b82f6', leafB: '#93c5fd', leafC: '#1d4ed8', leafOutline: '#0f172a', leafVein: '#dbeafe' },
    { id: 'apple-23', name: 'Аметистовое', rarity: 'uncommon', pattern: 'crystal', accent: '#f3e8ff', accent2: '#c084fc',
      light: '#e9d5ff', main: '#9333ea', dark: '#6b21a8', deep: '#2e1065', outline: '#1b0838',
      stem: '#581c87', leafA: '#7c3aed', leafB: '#d8b4fe', leafC: '#6d28d9', leafOutline: '#2e1065', leafVein: '#f3e8ff' },
    { id: 'apple-24', name: 'Рубиновое', rarity: 'uncommon', pattern: 'crystal', accent: '#ffe4e6', accent2: '#fb7185',
      light: '#fda4af', main: '#e11d48', dark: '#9f1239', deep: '#4c0519', outline: '#2b020d',
      stem: '#881337', leafA: '#be123c', leafB: '#fda4af', leafC: '#9f1239', leafOutline: '#4c0519', leafVein: '#ffe4e6' },
    { id: 'apple-25', name: 'Огненное', rarity: 'uncommon', pattern: 'flame', accent: '#fef08a', accent2: '#fb923c',
      light: '#fef08a', main: '#f97316', dark: '#dc2626', deep: '#7f1d1d', outline: '#3b0a0a',
      stem: '#7c2d12', leafA: '#f59e0b', leafB: '#fde047', leafC: '#dc2626', leafOutline: '#7c2d12', leafVein: '#fff7ed' },
    { id: 'apple-26', name: 'Ледниковое', rarity: 'uncommon', pattern: 'stars', accent: '#ffffff', accent2: '#cffafe',
      light: '#f0fdff', main: '#67e8f9', dark: '#0891b2', deep: '#164e63', outline: '#083344',
      stem: '#0e7490', leafA: '#0891b2', leafB: '#a5f3fc', leafC: '#0e7490', leafOutline: '#083344', leafVein: '#cffafe' },
    { id: 'apple-27', name: 'Полярное', rarity: 'uncommon', pattern: 'frost', accent: '#ffffff', accent2: '#bfdbfe',
      light: '#dbeafe', main: '#60a5fa', dark: '#1d4ed8', deep: '#1e3a8a', outline: '#0f1f4a',
      stem: '#1e40af', leafA: '#3b82f6', leafB: '#bfdbfe', leafC: '#1d4ed8', leafOutline: '#0f1f4a', leafVein: '#eff6ff' },
    { id: 'apple-28', name: 'Северное сияние', rarity: 'uncommon', pattern: 'aurora', accent: '#86efac', accent2: '#c084fc',
      light: '#a7f3d0', main: '#2dd4bf', dark: '#4338ca', deep: '#1e1b4b', outline: '#0b1030',
      stem: '#312e81', leafA: '#34d399', leafB: '#a7f3d0', leafC: '#6366f1', leafOutline: '#1e1b4b', leafVein: '#d1fae5' },
    { id: 'apple-29', name: 'Космическое', rarity: 'uncommon', pattern: 'galaxy', accent: '#fef08a', accent2: '#f0abfc',
      light: '#c4b5fd', main: '#6d28d9', dark: '#312e81', deep: '#0b0820', outline: '#05030f',
      stem: '#312e81', leafA: '#6366f1', leafB: '#c4b5fd', leafC: '#4338ca', leafOutline: '#0b0820', leafVein: '#e0e7ff' },
    { id: 'apple-30', name: 'Галактическое', rarity: 'uncommon', pattern: 'galaxy', accent: '#fef9c3', accent2: '#22d3ee',
      light: '#f0abfc', main: '#7c3aed', dark: '#1e1b4b', deep: '#050214', outline: '#02010a',
      stem: '#312e81', leafA: '#7c3aed', leafB: '#f0abfc', leafC: '#38bdf8', leafOutline: '#050214', leafVein: '#f5f3ff' },
    { id: 'apple-31', name: 'Кристальное', rarity: 'uncommon', pattern: 'crystal', accent: '#ffffff', accent2: '#e0f2fe',
      light: '#ffffff', main: '#bae6fd', dark: '#38bdf8', deep: '#075985', outline: '#0c4a6e',
      stem: '#0369a1', leafA: '#38bdf8', leafB: '#e0f2fe', leafC: '#0284c7', leafOutline: '#0c4a6e', leafVein: '#ffffff' },
    { id: 'apple-32', name: 'Неоновое', rarity: 'uncommon', pattern: 'neon', accent: '#22d3ee', accent2: '#f472b6',
      light: '#67e8f9', main: '#ec4899', dark: '#7e22ce', deep: '#1a0626', outline: '#0b0212',
      stem: '#6b21a8', leafA: '#22d3ee', leafB: '#f0abfc', leafC: '#a855f7', leafOutline: '#1a0626', leafVein: '#fdf4ff' },
    { id: 'apple-33', name: 'Кибер', rarity: 'uncommon', pattern: 'pixel', accent: '#f0abfc', accent2: '#22d3ee',
      light: '#5eead4', main: '#0ea5e9', dark: '#1e1b4b', deep: '#050816', outline: '#02040c',
      stem: '#312e81', leafA: '#22d3ee', leafB: '#a5f3fc', leafC: '#6366f1', leafOutline: '#050816', leafVein: '#f0abfc' },
    { id: 'apple-34', name: 'Пиксельное', rarity: 'uncommon', pattern: 'pixel', accent: '#fde047', accent2: '#f472b6',
      light: '#93c5fd', main: '#3b82f6', dark: '#1d4ed8', deep: '#172554', outline: '#0a1030',
      stem: '#1e3a8a', leafA: '#3b82f6', leafB: '#93c5fd', leafC: '#1d4ed8', leafOutline: '#0a1030', leafVein: '#fde047' },
    { id: 'apple-35', name: 'Радужное', rarity: 'uncommon', pattern: 'rainbow', accent: '#fde047', accent2: '#22d3ee',
      light: '#fecaca', main: '#f472b6', dark: '#8b5cf6', deep: '#1e1b4b', outline: '#1e1b4b',
      stem: '#5b21b6', leafA: '#22d3ee', leafB: '#a7f3d0', leafC: '#818cf8', leafOutline: '#1e1b4b', leafVein: '#fdf4ff' },

    // ---------- Редкие (10) ----------
    { id: 'apple-36', name: 'Звёздное', rarity: 'rare', pattern: 'stars', accent: '#fef9c3', accent2: '#ffffff', glow: '#fbbf24', sparkle: true, animated: true,
      light: '#fef08a', main: '#f59e0b', dark: '#7c3aed', deep: '#1e1b4b', outline: '#0b0820',
      stem: '#713f12', leafA: '#f59e0b', leafB: '#fde68a', leafC: '#7c3aed', leafOutline: '#1e1b4b', leafVein: '#fffbeb' },
    { id: 'apple-37', name: 'Лунное', rarity: 'rare', pattern: 'moon', accent: '#fef9c3', accent2: '#e0e7ff', glow: '#a5b4fc', sparkle: true, animated: true,
      light: '#e0e7ff', main: '#818cf8', dark: '#3730a3', deep: '#1e1b4b', outline: '#0b1026',
      stem: '#312e81', leafA: '#6366f1', leafB: '#c7d2fe', leafC: '#4338ca', leafOutline: '#1e1b4b', leafVein: '#f5f3ff' },
    { id: 'apple-38', name: 'Сердечное', rarity: 'rare', pattern: 'hearts', accent: '#ffe4e6', accent2: '#fb7185', glow: '#fb7185', sparkle: true, animated: true,
      light: '#fbcfe8', main: '#f43f5e', dark: '#be123c', deep: '#4c0519', outline: '#2b020d',
      stem: '#881337', leafA: '#e11d48', leafB: '#fda4af', leafC: '#be123c', leafOutline: '#4c0519', leafVein: '#ffe4e6' },
    { id: 'apple-39', name: 'Грозовое', rarity: 'rare', pattern: 'lightning', accent: '#fde047', accent2: '#a78bfa', glow: '#818cf8', sparkle: true, animated: true,
      light: '#c4b5fd', main: '#4f46e5', dark: '#1e1b4b', deep: '#050214', outline: '#02010a',
      stem: '#312e81', leafA: '#6366f1', leafB: '#c4b5fd', leafC: '#4338ca', leafOutline: '#050214', leafVein: '#fef9c3' },
    { id: 'apple-40', name: 'Вихревое', rarity: 'rare', pattern: 'swirl', accent: '#ffffff', accent2: '#67e8f9', glow: '#22d3ee', sparkle: true, animated: true,
      light: '#a5f3fc', main: '#06b6d4', dark: '#0e7490', deep: '#083344', outline: '#04222c',
      stem: '#155e75', leafA: '#06b6d4', leafB: '#a5f3fc', leafC: '#0891b2', leafOutline: '#083344', leafVein: '#ecfeff' },
    { id: 'apple-41', name: 'Инфернальное', rarity: 'rare', pattern: 'flame', accent: '#fde047', accent2: '#fb923c', glow: '#f97316', sparkle: true, animated: true,
      light: '#fef08a', main: '#f97316', dark: '#b91c1c', deep: '#450a0a', outline: '#1f0303',
      stem: '#7c2d12', leafA: '#f59e0b', leafB: '#fde047', leafC: '#dc2626', leafOutline: '#7c2d12', leafVein: '#fff7ed' },
    { id: 'apple-42', name: 'Морозная звезда', rarity: 'rare', pattern: 'crystal', accent: '#e0f2fe', accent2: '#ffffff', glow: '#bae6fd', sparkle: true, animated: true,
      light: '#ffffff', main: '#93c5fd', dark: '#2563eb', deep: '#0c4a6e', outline: '#082f49',
      stem: '#1e3a8a', leafA: '#60a5fa', leafB: '#e0f2fe', leafC: '#3b82f6', leafOutline: '#0c4a6e', leafVein: '#ffffff' },
    { id: 'apple-43', name: 'Чешуйчатое', rarity: 'rare', pattern: 'scales', accent: '#fef3c7', accent2: '#b45309', glow: '#fbbf24', sparkle: true, animated: true,
      light: '#fde68a', main: '#eab308', dark: '#92400e', deep: '#3b1a05', outline: '#1c0c02',
      stem: '#78350f', leafA: '#d97706', leafB: '#fde68a', leafC: '#b45309', leafOutline: '#78350f', leafVein: '#fffbeb' },
    { id: 'apple-44', name: 'Вулканическое', rarity: 'rare', pattern: 'volcano', accent: '#fde047', accent2: '#fb923c', glow: '#f97316', sparkle: true, animated: true,
      light: '#fdba74', main: '#dc2626', dark: '#7f1d1d', deep: '#1c0a0a', outline: '#0a0303',
      stem: '#431407', leafA: '#f97316', leafB: '#fde047', leafC: '#b91c1c', leafOutline: '#431407', leafVein: '#fff7ed' },
    { id: 'apple-45', name: 'Голографическое', rarity: 'rare', pattern: 'holo', accent: '#f0abfc', accent2: '#67e8f9', glow: '#c084fc', sparkle: true, animated: true,
      light: '#ffffff', main: '#c4b5fd', dark: '#818cf8', deep: '#312e81', outline: '#1e1b4b',
      stem: '#4338ca', leafA: '#a78bfa', leafB: '#f0abfc', leafC: '#22d3ee', leafOutline: '#1e1b4b', leafVein: '#ffffff' },

    // ---------- Легендарные (5) ----------
    { id: 'apple-46', name: 'Золотое яблоко', rarity: 'legendary', pattern: 'rings', accent: '#fffde7', accent2: '#f59e0b', glow: '#fde047', sparkle: true, animated: true,
      light: '#fff7c2', main: '#facc15', dark: '#ca8a04', deep: '#713f12', outline: '#3b2604',
      stem: '#92400e', leafA: '#b45309', leafB: '#fde68a', leafC: '#92400e', leafOutline: '#78350f', leafVein: '#fffbeb' },
    { id: 'apple-47', name: 'Призматическое', rarity: 'legendary', pattern: 'rainbow', accent: '#fde047', accent2: '#22d3ee', glow: '#e879f9', sparkle: true, animated: true,
      light: '#ffffff', main: '#f0abfc', dark: '#7c3aed', deep: '#1e1b4b', outline: '#10062b',
      stem: '#6d28d9', leafA: '#c084fc', leafB: '#fdf4ff', leafC: '#22d3ee', leafOutline: '#1e1b4b', leafVein: '#ffffff' },
    { id: 'apple-48', name: 'Космическая бездна', rarity: 'legendary', pattern: 'galaxy', accent: '#fef08a', accent2: '#22d3ee', glow: '#a855f7', sparkle: true, animated: true,
      light: '#f0abfc', main: '#4c1d95', dark: '#12061f', deep: '#020106', outline: '#000000',
      stem: '#1e1b4b', leafA: '#a855f7', leafB: '#f0abfc', leafC: '#22d3ee', leafOutline: '#020106', leafVein: '#f5f3ff' },
    { id: 'apple-49', name: 'Аврора', rarity: 'legendary', pattern: 'aurora', accent: '#86efac', accent2: '#f0abfc', glow: '#5eead4', sparkle: true, animated: true,
      light: '#d1fae5', main: '#22d3ee', dark: '#6366f1', deep: '#1e1b4b', outline: '#0b1030',
      stem: '#312e81', leafA: '#34d399', leafB: '#a7f3d0', leafC: '#818cf8', leafOutline: '#1e1b4b', leafVein: '#f0fdfa' },
    { id: 'apple-50', name: 'Феникс', rarity: 'legendary', pattern: 'flame', accent: '#fde047', accent2: '#fb923c', glow: '#f97316', sparkle: true, animated: true,
      light: '#fef08a', main: '#f43f5e', dark: '#b91c1c', deep: '#450a0a', outline: '#1f0303',
      stem: '#7c2d12', leafA: '#f59e0b', leafB: '#fde047', leafC: '#dc2626', leafOutline: '#7c2d12', leafVein: '#fff7ed' }
];

const DEFAULT_SNAKE_SKIN_ID = 'snake-01';
const DEFAULT_APPLE_SKIN_ID = 'apple-01';
const SNAKE_SKIN_BY_ID = new Map<string, SnakeSkinDef>(SNAKE_SKINS.map(skin => [skin.id, skin]));
const APPLE_SKIN_BY_ID = new Map<string, AppleSkinDef>(APPLE_SKINS.map(skin => [skin.id, skin]));

type SkinsTab = 'snake' | 'apple';
type SkinRarityFilter = RarityKey | 'all';

let selectedSnakeSkin: string = DEFAULT_SNAKE_SKIN_ID;
let selectedAppleSkin: string = DEFAULT_APPLE_SKIN_ID;
let skinsTab: SkinsTab = 'snake';
let skinsRarityFilter: SkinRarityFilter = 'all';
let skinSaveTimer: number | null = null;
let skinSaveInFlight = false;
let skinSaveDirty = false;

function normalizeSnakeSkinId(value: unknown): string {
    return typeof value === 'string' && SNAKE_SKIN_BY_ID.has(value) ? value : DEFAULT_SNAKE_SKIN_ID;
}

function normalizeAppleSkinId(value: unknown): string {
    return typeof value === 'string' && APPLE_SKIN_BY_ID.has(value) ? value : DEFAULT_APPLE_SKIN_ID;
}

function getSnakeSkin(id?: unknown): SnakeSkinDef {
    return SNAKE_SKIN_BY_ID.get(String(id || selectedSnakeSkin)) || SNAKE_SKIN_BY_ID.get(DEFAULT_SNAKE_SKIN_ID)!;
}

function getAppleSkin(id?: unknown): AppleSkinDef {
    return APPLE_SKIN_BY_ID.get(String(id || selectedAppleSkin)) || APPLE_SKIN_BY_ID.get(DEFAULT_APPLE_SKIN_ID)!;
}

// В командном режиме форма и узор скина сохраняются, а базовые цвета остаются командными,
// чтобы красных и синих было легко различить на поле.
function teamTintedSkin(skin: SnakeSkinDef, team: TeamKey): SnakeSkinDef {
    const base = TEAM_PALETTES[team] || SNAKE_PALETTE_BLUE;
    return {
        ...skin,
        palette: { ...base },
        eye: skin.eye || '#ffffff'
    };
}

function applySkinsFromAccount(): void {
    selectedSnakeSkin = currentAccount ? normalizeSnakeSkinId(currentAccount.snakeSkin) : DEFAULT_SNAKE_SKIN_ID;
    selectedAppleSkin = currentAccount ? normalizeAppleSkinId(currentAccount.appleSkin) : DEFAULT_APPLE_SKIN_ID;
    if (activeModal === 'skinsModal') {
        refreshSkinsUi();
        renderSkinsGrid();
    }
}

function setSkinsMessage(text: string, type = ''): void {
    if (!skinsMessage) return;
    skinsMessage.textContent = text || '';
    skinsMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function openSkins(tab?: SkinsTab): void {
    if (!currentAccount) {
        openAuthModal('login');
        setAuthMessage('Войдите в аккаунт, чтобы выбрать скины.', '');
        return;
    }
    if (tab === 'snake' || tab === 'apple') skinsTab = tab;
    setSkinsMessage('');
    renderSkinsModal();
    showModal('skinsModal');
}

function selectSkinsTab(tab: string): void {
    if (tab !== 'snake' && tab !== 'apple') return;
    if (skinsTab === tab) return;
    skinsTab = tab;
    renderSkinsGrid();
    updateSkinsTabsUi();
}

function selectSkinRarity(rarity: string): void {
    if (rarity !== 'all' && !(rarity in RARITIES)) return;
    skinsRarityFilter = rarity as SkinRarityFilter;
    updateSkinFiltersUi();
    renderSkinsGrid();
}

function updateSkinsTabsUi(): void {
    document.querySelectorAll<HTMLElement>('.skins-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.kind === skinsTab);
    });
}

function updateSkinFiltersUi(): void {
    document.querySelectorAll<HTMLElement>('.skin-filter').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.rarity === skinsRarityFilter);
    });
}

function refreshSkinsUi(): void {
    const snake = getSnakeSkin();
    const apple = getAppleSkin();
    if (skinSnakeName) skinSnakeName.textContent = snake.name;
    if (skinAppleName) skinAppleName.textContent = apple.name;
    if (skinSnakeRarity) {
        skinSnakeRarity.textContent = RARITIES[snake.rarity].label;
        skinSnakeRarity.className = `skin-rarity ${snake.rarity}`;
    }
    if (skinAppleRarity) {
        skinAppleRarity.textContent = RARITIES[apple.rarity].label;
        skinAppleRarity.className = `skin-rarity ${apple.rarity}`;
    }
    if (skinSnakePreview) drawSnakePreview(skinSnakePreview, snake, performance.now());
    if (skinApplePreview) drawApplePreview(skinApplePreview, apple, performance.now());
    if (skinsGrid) {
        const selectedId = skinsTab === 'snake' ? selectedSnakeSkin : selectedAppleSkin;
        skinsGrid.querySelectorAll<HTMLElement>('.skin-card').forEach(card => {
            card.classList.toggle('selected', card.dataset.skinId === selectedId);
        });
    }
}

let skinPreviewRaf: number | null = null;
let skinCardsLastDraw = 0;

function skinPreviewTick(): void {
    if (activeModal !== 'skinsModal') {
        skinPreviewRaf = null;
        skinCardsLastDraw = 0;
        return;
    }
    const now = performance.now();
    if (skinSnakePreview) drawSnakePreview(skinSnakePreview, getSnakeSkin(), now);
    if (skinApplePreview) drawApplePreview(skinApplePreview, getAppleSkin(), now);
    // Редкие и легендарные карточки тоже анимированы (обновляем ~20 раз в секунду).
    if (skinsGrid && now - skinCardsLastDraw >= 50) {
        skinCardsLastDraw = now;
        const cards = skinsGrid.querySelectorAll<HTMLElement>('.skin-card.rarity-rare, .skin-card.rarity-legendary');
        cards.forEach(card => {
            const id = card.dataset.skinId;
            const canvas = card.querySelector('canvas');
            if (!id || !canvas) return;
            if (skinsTab === 'snake') {
                const skin = SNAKE_SKIN_BY_ID.get(id);
                if (skin) drawSnakePreview(canvas, skin, now);
            } else {
                const skin = APPLE_SKIN_BY_ID.get(id);
                if (skin) drawApplePreview(canvas, skin, now);
            }
        });
    }
    skinPreviewRaf = requestAnimationFrame(skinPreviewTick);
}

function ensureSkinPreviewLoop(): void {
    if (skinPreviewRaf === null) skinPreviewRaf = requestAnimationFrame(skinPreviewTick);
}

function renderSkinsModal(): void {
    updateSkinsTabsUi();
    updateSkinFiltersUi();
    refreshSkinsUi();
    renderSkinsGrid();
    ensureSkinPreviewLoop();
}

function renderSkinsGrid(): void {
    if (!skinsGrid) return;
    skinsGrid.innerHTML = '';
    const list: (SnakeSkinDef | AppleSkinDef)[] = skinsTab === 'snake' ? SNAKE_SKINS : APPLE_SKINS;
    const filtered = list.filter(skin => skinsRarityFilter === 'all' || skin.rarity === skinsRarityFilter);
    const selectedId = skinsTab === 'snake' ? selectedSnakeSkin : selectedAppleSkin;
    for (const skin of filtered) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `skin-card rarity-${skin.rarity}${skin.id === selectedId ? ' selected' : ''}`;
        card.dataset.skinId = skin.id;

        const previewWrap = document.createElement('span');
        previewWrap.className = 'skin-card-preview';
        const preview = document.createElement('canvas');
        preview.width = 128;
        preview.height = 128;
        previewWrap.appendChild(preview);

        const name = document.createElement('span');
        name.className = 'skin-card-name';
        name.textContent = skin.name;

        const badge = document.createElement('span');
        badge.className = `skin-rarity ${skin.rarity}`;
        badge.textContent = RARITIES[skin.rarity].label;

        const check = document.createElement('span');
        check.className = 'skin-card-check';
        check.textContent = '✓';

        card.append(previewWrap, name, badge, check);
        card.addEventListener('click', () => {
            if (skinsTab === 'snake') selectSnakeSkin(skin.id);
            else selectAppleSkin(skin.id);
        });
        if (skinsTab === 'snake') drawSnakePreview(preview, skin as SnakeSkinDef, 0);
        else drawApplePreview(preview, skin as AppleSkinDef, 0);
        skinsGrid.appendChild(card);
    }
}

function selectSnakeSkin(id: string): void {
    if (!currentAccount) { openAuthModal('login'); return; }
    const next = normalizeSnakeSkinId(id);
    if (next === selectedSnakeSkin) return;
    selectedSnakeSkin = next;
    refreshSkinsUi();
    scheduleSkinSave();
}

function selectAppleSkin(id: string): void {
    if (!currentAccount) { openAuthModal('login'); return; }
    const next = normalizeAppleSkinId(id);
    if (next === selectedAppleSkin) return;
    selectedAppleSkin = next;
    refreshSkinsUi();
    scheduleSkinSave();
}

function scheduleSkinSave(): void {
    skinSaveDirty = true;
    setSkinsMessage('Сохраняем выбор…', '');
    if (skinSaveInFlight) return;
    if (skinSaveTimer !== null) clearTimeout(skinSaveTimer);
    skinSaveTimer = window.setTimeout(() => {
        skinSaveTimer = null;
        flushSkinSave();
    }, 220);
}

async function flushSkinSave(): Promise<void> {
    if (skinSaveInFlight || !skinSaveDirty) return;
    const acc = currentAccount;
    if (!acc) { skinSaveDirty = false; return; }
    skinSaveDirty = false;
    const accId = acc.id;
    const payload = { snakeSkin: selectedSnakeSkin, appleSkin: selectedAppleSkin };
    skinSaveInFlight = true;
    try {
        const saved = await patchAccount(accId, payload);
        if (!saved || saved.success === false) throw new Error('Не удалось сохранить выбор');
        if (currentAccount && currentAccount.id === accId) {
            currentAccount.snakeSkin = payload.snakeSkin;
            currentAccount.appleSkin = payload.appleSkin;
            saveSessionCache();
        }
        if (!skinSaveDirty) setSkinsMessage('Выбор сохранён в аккаунте.', 'ok');
    } catch (err) {
        if (!skinSaveDirty) setSkinsMessage('Не удалось сохранить выбор. Проверьте интернет и попробуйте ещё раз.', 'error');
    } finally {
        skinSaveInFlight = false;
        if (skinSaveDirty && currentAccount) {
            if (skinSaveTimer !== null) clearTimeout(skinSaveTimer);
            skinSaveTimer = window.setTimeout(() => {
                skinSaveTimer = null;
                flushSkinSave();
            }, 220);
        }
    }
}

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

function updateMpSpeedPicker(): void {
    document.querySelectorAll<HTMLElement>('#mpSpeedPick .mp-speed-choice').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.speed === mpSpeedChoice);
    });
}

function selectMpSpeed(speed: string): void {
    mpSpeedChoice = normalizeMpSpeed(speed);
    try { localStorage.setItem('snakeMpSpeed', mpSpeedChoice); } catch (err) { }
    updateMpSpeedPicker();
}

function setMpRoomSpeed(speed: string): void {
    if (!mpSocket || mpSocket.readyState !== WebSocket.OPEN || !mpRoom) return;
    if (mpRoom.hostId !== mpYouId) return;
    if (mpRoom.state !== 'lobby' && mpRoom.state !== 'matchOver') return;
    const key = normalizeMpSpeed(speed);
    if (normalizeMpSpeed(mpRoom.speed) === key) return;
    setMpRoomMessage('');
    mpSocket.send(JSON.stringify({ type: 'speed', speed: key }));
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
    updateMpSpeedPicker();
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

    const params = new URLSearchParams({
        mode,
        name: currentAccount.name,
        team: mpTeamChoice,
        skin: selectedSnakeSkin,
        speed: mpSpeedChoice,
        account: currentAccount.id
    });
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
            } else {
                // Сохраняем текст ошибки сервера (например, «Комната не найдена»),
                // который resetMpState() только что очистил.
                setMpMessage(lastMessage, 'error');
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
        mpTickMs = msg.tickMs || (mpRoom && mpRoom.tickMs) || 140;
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
        mpTickMs = msg.tickMs || msg.tick?.tickMs || (mpRoom && mpRoom.tickMs) || 140;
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
        mpTickMs = msg.tickMs || (mpRoom && mpRoom.tickMs) || 140;
        mpLastTickAt = performance.now();
        if (msg.teamScores) mpRoom.teamScores = msg.teamScores;
        if (msg.roundWins) mpRoom.roundWins = msg.roundWins;
        if (msg.winsToMatch) mpRoom.winsToMatch = msg.winsToMatch;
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
            const winner = result.matchOver && result.matchWinner ? result.matchWinner : result.winner;
            if (winner === 'draw') playTone(440, 0.2, 'sine', 0.07);
            else if (me && me.team === winner) {
                playTone(880, 0.11, 'triangle', 0.08);
                setTimeout(() => playTone(1100, 0.16, 'triangle', 0.08), 120);
                if (result.matchOver) setTimeout(() => playTone(1320, 0.24, 'triangle', 0.09), 280);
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
    mpTickMs = 140;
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

function buildMpInviteLink(): string {
    if (!mpRoom) return '';
    try {
        const url = new URL(location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('room', mpRoom.code);
        return url.toString();
    } catch (err) {
        return `${location.origin}${location.pathname}?room=${encodeURIComponent(mpRoom.code)}`;
    }
}

function copyMpLink(): void {
    if (!mpRoom) return;
    const link = buildMpInviteLink();
    const done = () => showToast('Ссылка на комнату скопирована');
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link)
            .then(done)
            .catch(() => showToast(`Ссылка: ${link}`));
    } else {
        showToast(`Ссылка: ${link}`);
    }
}

function readRoomInviteFromUrl(): string {
    try {
        const params = new URLSearchParams(location.search);
        const room = (params.get('room') || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,6}$/.test(room)) return '';
        const team = params.get('team');
        if (team === 'red' || team === 'blue' || team === 'auto') selectMpTeam(team);
        const speed = params.get('speed');
        if (speed) selectMpSpeed(speed);
        return room;
    } catch (err) {
        return '';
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
    const wins = mpRoom.roundWins || { red: 0, blue: 0, draw: 0 };
    setMpText(mpRedScore, String(scores.red || 0));
    setMpText(mpBlueScore, String(scores.blue || 0));
    setMpText(mpRedWinsHud, String(wins.red || 0));
    setMpText(mpBlueWinsHud, String(wins.blue || 0));
    updateMpCountdown();
    renderMpRoomViewIfChanged();
}

function updateMpCountdown(): void {
    if (!mpRoom) return;
    const room = mpRoom;
    const now = Date.now() + mpClockOffset;
    const speedText = mpSpeedLabel(room.speed, true);
    let timerText = '—';
    let roundText = 'Лобби';
    let roomStateText = `Ожидание игроков · ${speedText}`;

    if (room.state === 'playing') {
        const remainingMs = mpState
            ? Math.max(0, mpState.remaining - (performance.now() - mpLastTickAt))
            : Math.max(0, (room.roundEndsAt || now) - now);
        const sec = Math.max(0, Math.ceil(remainingMs / 1000));
        timerText = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        roundText = `Раунд ${room.round} · ${speedText}`;
        roomStateText = `Раунд ${room.round} идёт · ${speedText}`;
    } else if (room.state === 'lobby') {
        if (room.startAt != null) {
            const sec = Math.max(0, Math.ceil((room.startAt - now) / 1000));
            timerText = String(sec);
            roundText = 'Старт';
            roomStateText = `Старт через ${sec} с · ${speedText}`;
        } else {
            roundText = 'Лобби';
            roomStateText = `Ожидание игроков · ${speedText}`;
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
    } else if (room.state === 'matchOver') {
        roundText = 'Матч завершён';
        if (room.nextAt != null) {
            const sec = Math.max(0, Math.ceil((room.nextAt - now) / 1000));
            timerText = String(sec);
            roomStateText = `Новый матч через ${sec} с`;
        } else {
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
        const target = room.winsToMatch || MP_MATCH_WINS;
        if (result) {
            title = result.winner === 'draw'
                ? '🤝 Ничья в раунде'
                : result.winner === 'red' ? '🏆 Победа красных!' : '🏆 Победа синих!';
            showScore = true;
            red = String(result.red);
            blue = String(result.blue);
            const lines: string[] = [];
            if (me) {
                lines.push(result.winner === 'draw'
                    ? 'Раунд завершён вничью.'
                    : result.winner === me.team ? 'Ваша команда победила в раунде!' : 'Ваша команда уступила в раунде.');
                lines.push(`Ваш счёт в раунде: ${me.score || 0}.`);
            }
            lines.push(`Счёт серии: 🏆 ${room.roundWins.red || 0} : ${room.roundWins.blue || 0} (до ${target} побед).`);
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
    } else if (room.state === 'matchOver') {
        const winner = room.matchWinner || (room.lastResult && room.lastResult.matchWinner) || null;
        const target = room.winsToMatch || MP_MATCH_WINS;
        const seriesRed = room.roundWins ? room.roundWins.red || 0 : 0;
        const seriesBlue = room.roundWins ? room.roundWins.blue || 0 : 0;
        title = winner === 'red'
            ? '🏆 Красные выиграли матч!'
            : winner === 'blue' ? '🏆 Синие выиграли матч!' : '🏆 Матч завершён!';
        showScore = true;
        red = String(seriesRed);
        blue = String(seriesBlue);
        const lines: string[] = [];
        if (me) {
            if (winner) {
                lines.push(winner === me.team ? 'Ваша команда победила в матче!' : 'Ваша команда уступила в матче.');
                if (winner === me.team) lines.push('Победа засчитана в таблицу команд 🏆.');
            }
            lines.push(`Ваш счёт в последнем раунде: ${me.score || 0}.`);
        }
        lines.push(`Счёт серии: ${seriesRed} : ${seriesBlue} (до ${target} побед).`);
        if (room.nextAt != null) {
            const sec = Math.max(0, Math.ceil((room.nextAt - now) / 1000));
            lines.push(`Новый матч через ${sec} с.`);
        } else {
            lines.push('Ждём игроков в обеих командах.');
        }
        text = lines.join('\n');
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

    const target = room.winsToMatch || MP_MATCH_WINS;
    const speedKey = normalizeMpSpeed(room.speed);
    setMpText(mpRoomCodeLabel, room.code);
    setMpText(mpRedWins, `🏆 ${room.roundWins.red || 0} / ${target}`);
    setMpText(mpBlueWins, `🏆 ${room.roundWins.blue || 0} / ${target}`);
    renderMpTeamPlayers(mpRedPlayers, room, 'red');
    renderMpTeamPlayers(mpBluePlayers, room, 'blue');

    const counts = teamCountsInRoom(room);
    const bothTeams = counts.red > 0 && counts.blue > 0;
    const me = myMpPlayer(room);
    const isHost = room.hostId === mpYouId;
    const canChangeSpeed = isHost && (room.state === 'lobby' || room.state === 'matchOver');
    document.querySelectorAll<HTMLElement>('#mpRoomSpeedPick .mp-speed-choice').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.speed === speedKey);
        (btn as HTMLButtonElement).disabled = !canChangeSpeed;
    });
    setMpText(mpRoomSpeedNote, canChangeSpeed
        ? 'Скорость можно менять в лобби и перед новым матчем.'
        : (isHost ? 'Скорость изменится после завершения матча.' : 'Скорость выбирает создатель комнаты.'));

    mpStartBtn.hidden = !isHost || room.state === 'playing';
    mpStartBtn.disabled = !bothTeams;
    mpStartBtn.textContent = room.state === 'roundOver'
        ? '▶️ Следующий раунд'
        : room.state === 'matchOver' ? '🔄 Новый матч' : '▶️ Начать матч';

    const targetTeam: TeamKey = me && me.team === 'red' ? 'blue' : 'red';
    mpSwitchBtn.hidden = room.state === 'playing';
    mpSwitchBtn.disabled = counts[targetTeam] >= room.maxTeam;
    mpSwitchBtn.textContent = `🔁 Перейти в ${targetTeam === 'red' ? '🔴 Красные' : '🔵 Синие'}`;

    const hostPlayer = room.players.find(player => player.id === room.hostId);
    let hint = me ? `Вы в команде ${teamDisplay(me.team)}. ` : '';
    hint += `Матч идёт до ${target} побед в раундах. Скорость: ${mpSpeedLabel(speedKey, true)}. `;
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

    const now = performance.now();
    for (const apple of mpState.apples || []) drawAppleAt(apple, now);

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
        const skin = teamTintedSkin(getSnakeSkin(snake.skin), snake.team);
        drawSnakeBody(cells, snake.dir, skin, null, snake.dir, now);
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

// ===================== ОТРИСОВКА СКИНОВ =====================
function hexToRgba(hex: string, alpha: number): string {
    const value = String(hex || '').trim();
    let r = 255, g = 255, b = 255;
    if (/^#[0-9a-f]{6}$/i.test(value)) {
        const n = parseInt(value.slice(1), 16);
        r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
    } else if (/^#[0-9a-f]{3}$/i.test(value)) {
        const n = parseInt(value.slice(1), 16);
        r = ((n >> 8) & 15) * 17; g = ((n >> 4) & 15) * 17; b = (n & 15) * 17;
    } else {
        return value || `rgba(255, 255, 255, ${alpha})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function skinNoise(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

function traceStar4Path(x: number, y: number, outer: number, inner: number, rotation = -Math.PI / 2): void {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = rotation + i * Math.PI / 4;
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
}

function traceStar5Path(x: number, y: number, outer: number, inner: number, rotation = -Math.PI / 2): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = rotation + i * Math.PI / 5;
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
}

function traceHeartPath(x: number, y: number, size: number): void {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.95);
    ctx.bezierCurveTo(x - size * 1.5, y - size * 0.05, x - size * 0.8, y - size * 1.2, x, y - size * 0.35);
    ctx.bezierCurveTo(x + size * 0.8, y - size * 1.2, x + size * 1.5, y - size * 0.05, x, y + size * 0.95);
    ctx.closePath();
}

function drawSnowflake(x: number, y: number, size: number, color: string, alpha: number, rotation = 0): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.strokeStyle = hexToRgba(color, alpha);
    ctx.lineWidth = Math.max(1, size * 0.16);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
        const angle = i * Math.PI / 3;
        const dx = Math.cos(angle) * size;
        const dy = Math.sin(angle) * size;
        ctx.beginPath();
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
        ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const bx = Math.cos(angle) * size * 0.62;
        const by = Math.sin(angle) * size * 0.62;
        const branch = size * 0.32;
        for (const turn of [-0.7, 0.7]) {
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(angle + turn) * branch, by + Math.sin(angle + turn) * branch);
            ctx.stroke();
        }
    }
    ctx.restore();
}

function isRareOrLegendary(skin: { rarity: RarityKey }): boolean {
    return skin.rarity === 'rare' || skin.rarity === 'legendary';
}

function isLegendary(skin: { rarity: RarityKey }): boolean {
    return skin.rarity === 'legendary';
}

function drawApplePattern(skin: AppleSkinDef, cx: number, cy: number, r: number, t: number, accent: string, accent2: string): void {
    const pattern = skin.pattern;
    if (pattern === 'classic') return;
    const pad = r * 1.3;
    const left = cx - pad;
    const top = cy - pad;
    const size = pad * 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Обычные скины выглядят проще: узор мягче и без дополнительных эффектов.
    if (skin.rarity === 'common') ctx.globalAlpha = 0.62;

    switch (pattern) {
        case 'stripes': {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.22);
            for (let i = -2; i <= 2; i++) {
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, i % 2 === 0 ? 0.34 : 0.2);
                ctx.fillRect(i * r * 0.52 - r * 0.13, -pad, r * 0.26, pad * 2);
            }
            ctx.restore();
            break;
        }
        case 'dots': {
            for (let i = 0; i < 16; i++) {
                const angle = skinNoise(i * 3.1 + 1) * Math.PI * 2;
                const dist = Math.sqrt(skinNoise(i * 5.7 + 2)) * r * 1.0;
                const x = cx + Math.cos(angle) * dist;
                const y = cy + Math.sin(angle) * dist;
                ctx.beginPath();
                ctx.arc(x, y, r * (0.055 + 0.04 * skinNoise(i + 9)), 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(i % 3 === 0 ? accent2 : accent, 0.68);
                ctx.fill();
            }
            break;
        }
        case 'candy': {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(0.62);
            for (let i = -5; i <= 5; i++) {
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.4);
                ctx.fillRect(i * r * 0.4 - r * 0.085, -pad, r * 0.17, pad * 2);
            }
            ctx.restore();
            break;
        }
        case 'honey': {
            const hexR = r * 0.32;
            ctx.lineWidth = r * 0.045;
            for (let row = -3; row <= 3; row++) {
                for (let col = -3; col <= 3; col++) {
                    const x = cx + col * hexR * 1.62 + (row % 2 === 0 ? 0 : hexR * 0.81);
                    const y = cy + row * hexR * 1.42;
                    ctx.beginPath();
                    for (let k = 0; k < 6; k++) {
                        const a = Math.PI / 6 + k * Math.PI / 3;
                        const px = x + Math.cos(a) * hexR;
                        const py = y + Math.sin(a) * hexR;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(accent2, 0.16);
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(accent, 0.6);
                    ctx.stroke();
                }
            }
            break;
        }
        case 'plaid': {
            ctx.save();
            ctx.translate(cx, cy);
            for (let i = -3; i <= 3; i++) {
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.28);
                ctx.fillRect(i * r * 0.42 - r * 0.1, -pad, r * 0.2, pad * 2);
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent2 : accent, 0.24);
                ctx.fillRect(-pad, i * r * 0.42 - r * 0.1, pad * 2, r * 0.2);
            }
            ctx.restore();
            break;
        }
        case 'rings': {
            if (isLegendary(skin)) {
                // Золотое яблоко: вращающиеся лучи, кольца и солнечная печать.
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(t * 0.55);
                ctx.lineCap = 'round';
                for (let i = 0; i < 12; i++) {
                    const a = i * Math.PI / 6;
                    const r0 = r * 0.58;
                    const r1 = r * (i % 2 === 0 ? 1.04 : 0.87);
                    const pulse = 0.6 + 0.4 * Math.sin(t * 3 + i * 0.9);
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
                    ctx.lineTo(Math.cos(a) * r1 * (0.9 + 0.1 * pulse), Math.sin(a) * r1 * (0.9 + 0.1 * pulse));
                    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.38 + 0.34 * pulse);
                    ctx.lineWidth = r * 0.06;
                    ctx.stroke();
                }
                ctx.restore();
                for (let ring = 3; ring >= 1; ring--) {
                    const radius = r * 0.25 * ring;
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate(t * (ring % 2 === 0 ? -0.65 : 0.85) / ring);
                    ctx.beginPath();
                    ctx.arc(0, 0, radius, 0, Math.PI * 2);
                    ctx.setLineDash([r * 0.42, r * 0.22]);
                    ctx.lineDashOffset = t * r * 0.85 * (ring % 2 === 0 ? 1 : -1);
                    ctx.strokeStyle = hexToRgba(ring % 2 === 0 ? accent2 : accent, ring === 2 ? 0.82 : 0.72);
                    ctx.lineWidth = r * (ring === 2 ? 0.1 : 0.075);
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(skin.deep, 0.55);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent, 0.95);
                ctx.lineWidth = r * 0.065;
                ctx.stroke();
                const spin = t * 0.9;
                traceStar4Path(cx, cy, r * 0.2 * (0.9 + 0.1 * Math.sin(t * 3.5)), r * 0.072, spin);
                ctx.fillStyle = hexToRgba(accent, 0.95);
                ctx.fill();
                break;
            }
            for (let i = 4; i >= 1; i--) {
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.24 * i, 0, Math.PI * 2);
                ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.42);
                ctx.lineWidth = r * 0.085;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(accent, 0.55);
            ctx.fill();
            break;
        }
        case 'frost': {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.fillRect(left, top, size, size);
            const frost = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
            frost.addColorStop(0, hexToRgba(accent, 0.38));
            frost.addColorStop(0.5, hexToRgba(accent2, 0.05));
            frost.addColorStop(1, hexToRgba(accent2, 0.34));
            ctx.fillStyle = frost;
            ctx.fillRect(left, top, size, size);
            drawSnowflake(cx - r * 0.36, cy - r * 0.1, r * 0.26, accent, 0.85);
            drawSnowflake(cx + r * 0.34, cy + r * 0.32, r * 0.2, accent, 0.75);
            drawSnowflake(cx + r * 0.05, cy - r * 0.55, r * 0.14, '#ffffff', 0.8);
            break;
        }
        case 'scales': {
            const animated = !!skin.animated;
            for (let row = 0; row < 7; row++) {
                for (let col = -4; col <= 4; col++) {
                    const x = cx + col * r * 0.34 + (row % 2 === 0 ? 0 : r * 0.17);
                    const y = cy - r * 1.05 + row * r * 0.3;
                    const wave = animated ? 0.5 + 0.5 * Math.sin(t * 3.2 + row * 0.85 + col * 0.6) : 0.5;
                    ctx.beginPath();
                    ctx.arc(x, y, r * 0.2, 0, Math.PI);
                    if (animated) {
                        ctx.fillStyle = hexToRgba(row % 2 === 0 ? accent : accent2, 0.1 + 0.26 * wave);
                        ctx.fill();
                    }
                    ctx.strokeStyle = hexToRgba(row % 2 === 0 ? accent : accent2, animated ? 0.38 + 0.52 * wave : 0.55);
                    ctx.lineWidth = r * (animated ? 0.035 + 0.025 * wave : 0.045);
                    ctx.stroke();
                    if (animated && (row + col) % 3 === 0) {
                        ctx.beginPath();
                        ctx.arc(x, y - r * 0.03, r * 0.045 * (0.6 + 0.8 * wave), 0, Math.PI * 2);
                        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.55 * wave})`;
                        ctx.fill();
                    }
                }
            }
            if (animated) {
                // Пробегающая волна золотого блеска.
                const sweepX = cx - r * 1.1 + ((t * 0.45) % 1) * r * 2.2;
                const sweep = ctx.createLinearGradient(sweepX - r * 0.28, 0, sweepX + r * 0.28, 0);
                sweep.addColorStop(0, 'rgba(255, 255, 255, 0)');
                sweep.addColorStop(0.5, 'rgba(255, 255, 255, 0.34)');
                sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = sweep;
                ctx.fillRect(sweepX - r * 0.28, top, r * 0.56, size);
            }
            break;
        }
        case 'swirl': {
            const drawSwirlArm = (color: string, alpha: number, width: number, dir: number, phase: number, turns: number, ox: number, oy: number, step: number, speed: number) => {
                ctx.beginPath();
                for (let i = 0; i <= turns; i++) {
                    const angle = dir * i * 0.24 + dir * t * speed + phase;
                    const radius = r * 0.03 + i * r * step;
                    const x = cx + ox + Math.cos(angle) * radius;
                    const y = cy + oy + Math.sin(angle) * radius;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = hexToRgba(color, alpha);
                ctx.lineWidth = r * width;
                ctx.stroke();
            };
            const spin = skin.animated ? 0.85 : 0.5;
            drawSwirlArm(accent, 0.72, 0.085, 1, 0, 90, 0, 0, 0.011, spin);
            drawSwirlArm(accent2, 0.6, 0.055, -1, 1.5, 70, r * 0.1, r * 0.1, 0.012, spin);
            if (skin.animated) {
                drawSwirlArm('#ffffff', 0.42, 0.04, 1, Math.PI, 68, -r * 0.06, r * 0.05, 0.012, -spin * 0.8);
                drawSwirlArm(accent2, 0.45, 0.045, -1, 0.5, 64, r * 0.04, -r * 0.08, 0.013, spin * 1.15);
                // Пульсирующий центр вихря.
                const corePulse = 0.7 + 0.3 * Math.sin(t * 4);
                const core = ctx.createRadialGradient(cx + r * 0.04, cy + r * 0.04, r * 0.01, cx + r * 0.04, cy + r * 0.04, r * 0.34);
                core.addColorStop(0, `rgba(255, 255, 255, ${0.85 * corePulse})`);
                core.addColorStop(0.45, hexToRgba(accent2, 0.5 * corePulse));
                core.addColorStop(1, hexToRgba(accent2, 0));
                ctx.fillStyle = core;
                ctx.beginPath();
                ctx.arc(cx + r * 0.04, cy + r * 0.04, r * 0.34, 0, Math.PI * 2);
                ctx.fill();
                // Капли, увлекаемые воронкой.
                for (let i = 0; i < 7; i++) {
                    const angle = t * 1.6 + i * Math.PI * 2 / 7;
                    const dist = r * (0.62 + 0.08 * Math.sin(t * 2.4 + i));
                    const x = cx + Math.cos(angle) * dist;
                    const y = cy + Math.sin(angle) * dist;
                    ctx.beginPath();
                    ctx.arc(x, y, r * (0.035 + 0.018 * Math.sin(t * 4 + i)), 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.75);
                    ctx.fill();
                }
            }
            break;
        }
        case 'rainbow': {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.5 + (skin.animated ? Math.sin(t * 0.9) * 0.2 : 0));
            const hueShift = skin.animated ? t * 140 : 0;
            for (let i = -7; i <= 7; i++) {
                const hue = (((i * 34 + hueShift) % 360) + 360) % 360;
                const sway = skin.animated ? Math.sin(t * 2.6 + i * 0.7) * r * 0.055 : 0;
                ctx.fillStyle = `hsla(${hue}, 92%, ${skin.animated ? 67 : 64}%, ${skin.animated ? 0.52 : 0.46})`;
                ctx.fillRect(i * r * 0.34 - r * 0.19 + sway, -pad * 1.4, r * 0.36, pad * 2.8);
                if (skin.animated) {
                    ctx.fillStyle = `hsla(${(hue + 40) % 360}, 100%, 88%, ${0.22 + 0.16 * Math.sin(t * 3 + i)})`;
                    ctx.fillRect(i * r * 0.34 - r * 0.045 + sway, -pad * 1.4, r * 0.09, pad * 2.8);
                }
            }
            ctx.restore();
            if (skin.animated) {
                // Призматические грани поверх радужных полос.
                const shards: [number, number][][] = [
                    [[-0.72, -0.62], [-0.05, -0.86], [-0.22, -0.24]],
                    [[0.12, -0.72], [0.76, -0.34], [0.2, -0.12]],
                    [[-0.68, 0.28], [-0.12, 0.02], [-0.32, 0.72]],
                    [[0.18, 0.12], [0.72, 0.32], [0.26, 0.76]]
                ];
                shards.forEach((shard, index) => {
                    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + index * 1.6);
                    ctx.beginPath();
                    shard.forEach(([sx, sy], i) => {
                        const x = cx + sx * r;
                        const y = cy + sy * r;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.closePath();
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.1 + 0.22 * pulse})`;
                    ctx.fill();
                    ctx.strokeStyle = `hsla(${(t * 90 + index * 80) % 360}, 100%, 86%, ${0.35 + 0.35 * pulse})`;
                    ctx.lineWidth = r * 0.03;
                    ctx.stroke();
                });
            }
            if (isLegendary(skin)) {
                // Призматический единорог: радужная спираль вокруг яблока и сияющий рог.
                ctx.save();
                ctx.translate(cx, cy);
                for (let i = 0; i < 12; i++) {
                    const prog = ((t * 0.5 + i / 12) % 1 + 1) % 1;
                    const angle = i * Math.PI * 2 / 12 + t * 0.9;
                    const orbit = r * (1.1 + 0.16 * Math.sin(t * 2.2 + i * 1.4));
                    const x = Math.cos(angle) * orbit;
                    const y = Math.sin(angle) * orbit * 0.92;
                    const hue = (i * 30 + t * 180) % 360;
                    ctx.beginPath();
                    ctx.arc(x, y, r * 0.085 * (0.7 + 0.3 * Math.sin(prog * Math.PI)), 0, Math.PI * 2);
                    ctx.fillStyle = `hsla(${hue}, 100%, 78%, ${0.55 + 0.4 * Math.sin(prog * Math.PI)})`;
                    ctx.fill();
                }
                ctx.restore();
                const hornBaseY = cy - r * 0.94;
                const tipX = cx + Math.sin(t * 1.6) * r * 0.08;
                const tipY = cy - r * 1.52 + Math.sin(t * 2.1) * r * 0.04;
                const hornGrad = ctx.createLinearGradient(cx, hornBaseY, tipX, tipY);
                hornGrad.addColorStop(0, hexToRgba(accent, 0.9));
                hornGrad.addColorStop(0.5, hexToRgba('#ffffff', 0.95));
                hornGrad.addColorStop(1, hexToRgba(accent2, 0.9));
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.16, hornBaseY);
                ctx.quadraticCurveTo(cx - r * 0.04, cy - r * 1.25, tipX, tipY);
                ctx.quadraticCurveTo(cx + r * 0.1, cy - r * 1.2, cx + r * 0.16, hornBaseY);
                ctx.closePath();
                ctx.fillStyle = hornGrad;
                ctx.fill();
                traceStar4Path(tipX, tipY, r * 0.2 * (0.7 + 0.3 * Math.sin(t * 4)), r * 0.06, t);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                ctx.fill();
            }
            break;
        }
        case 'galaxy': {
            ctx.fillStyle = hexToRgba(skin.deep, 0.58);
            ctx.fillRect(left, top, size, size);
            const nebula1 = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.2, r * 0.05, cx - r * 0.3, cy - r * 0.2, r * 0.9);
            nebula1.addColorStop(0, hexToRgba(accent2, 0.55));
            nebula1.addColorStop(1, hexToRgba(accent2, 0));
            ctx.fillStyle = nebula1;
            ctx.fillRect(left, top, size, size);
            const nebula2 = ctx.createRadialGradient(cx + r * 0.35, cy + r * 0.3, r * 0.04, cx + r * 0.35, cy + r * 0.3, r * 0.85);
            nebula2.addColorStop(0, hexToRgba(skin.light, 0.5));
            nebula2.addColorStop(1, hexToRgba(skin.light, 0));
            ctx.fillStyle = nebula2;
            ctx.fillRect(left, top, size, size);
            for (let i = 0; i < 22; i++) {
                const angle = skinNoise(i * 2.7 + 0.3) * Math.PI * 2;
                const dist = Math.sqrt(skinNoise(i * 6.3 + 1.1)) * r * 1.05;
                const x = cx + Math.cos(angle) * dist;
                const y = cy + Math.sin(angle) * dist;
                const twinkle = skin.animated ? 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7) : 0.85;
                ctx.beginPath();
                ctx.arc(x, y, r * (0.022 + 0.03 * skinNoise(i + 5)), 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(i % 4 === 0 ? accent : '#ffffff', Math.max(0.25, twinkle));
                ctx.fill();
            }
            if (skin.animated) {
                // Космическая бездна: спиральные рукава, аккреционное кольцо, чёрная дыра и падающая звезда.
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(t * 0.55);
                ctx.lineCap = 'round';
                for (let arm = 0; arm < 3; arm++) {
                    ctx.beginPath();
                    for (let i = 0; i <= 26; i++) {
                        const k = i / 26;
                        const angle = arm * Math.PI * 2 / 3 + k * 4.6;
                        const radius = r * (0.08 + k * 0.92);
                        const x = Math.cos(angle) * radius;
                        const y = Math.sin(angle) * radius * 0.94;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    const grad = ctx.createLinearGradient(-r, -r, r, r);
                    grad.addColorStop(0, hexToRgba(accent2, 0.9));
                    grad.addColorStop(0.55, hexToRgba(skin.light, 0.65));
                    grad.addColorStop(1, hexToRgba(accent, 0));
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = r * 0.1;
                    ctx.stroke();
                }
                ctx.restore();
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(-0.35 + Math.sin(t * 0.7) * 0.12);
                ctx.beginPath();
                ctx.ellipse(0, 0, r * 0.58, r * 0.24, 0, 0, Math.PI * 2);
                ctx.setLineDash([r * 0.55, r * 0.18]);
                ctx.lineDashOffset = -t * r * 1.2;
                ctx.strokeStyle = hexToRgba(accent, 0.72);
                ctx.lineWidth = r * 0.07;
                ctx.lineCap = 'round';
                ctx.stroke();
                ctx.restore();
                const core = ctx.createRadialGradient(cx, cy, r * 0.02, cx, cy, r * 0.3);
                core.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
                core.addColorStop(0.62, hexToRgba(skin.deep, 0.92));
                core.addColorStop(0.82, hexToRgba(accent2, 0.85));
                core.addColorStop(1, hexToRgba(accent2, 0));
                ctx.fillStyle = core;
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.3 * (1 + 0.05 * Math.sin(t * 3.2)), 0, Math.PI * 2);
                ctx.fill();
                const shoot = (t * 0.42) % 1;
                const sx = cx - r * 0.9 + shoot * r * 1.8;
                const sy = cy - r * 0.75 + shoot * r * 0.9;
                const trail = ctx.createLinearGradient(sx - r * 0.38, sy - r * 0.19, sx, sy);
                trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
                trail.addColorStop(1, hexToRgba(accent, 0.95));
                ctx.strokeStyle = trail;
                ctx.lineWidth = r * 0.055;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(sx - r * 0.38, sy - r * 0.19);
                ctx.lineTo(sx, sy);
                ctx.stroke();
                traceStar4Path(sx, sy, r * 0.12, r * 0.035);
                ctx.fillStyle = hexToRgba('#ffffff', 0.95);
                ctx.fill();
            }
            break;
        }
        case 'stars': {
            const starPts: { x: number; y: number; rad: number; color: string; phase: number }[] = [];
            for (let i = 0; i < 11; i++) {
                const angle = skinNoise(i * 4.3 + 0.9) * Math.PI * 2;
                const dist = Math.sqrt(skinNoise(i * 7.9 + 2.2)) * r * 0.95;
                starPts.push({
                    x: cx + Math.cos(angle) * dist,
                    y: cy + Math.sin(angle) * dist,
                    rad: r * (0.11 + 0.13 * skinNoise(i * 1.9 + 4)),
                    color: i % 3 === 0 ? accent2 : accent,
                    phase: i * 1.7
                });
            }
            if (skin.animated) {
                // Созвездие: тонкие линии между звёздами.
                ctx.beginPath();
                starPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
                ctx.strokeStyle = hexToRgba(accent, 0.26);
                ctx.lineWidth = r * 0.025;
                ctx.stroke();
            }
            starPts.forEach((p, i) => {
                const twinkle = skin.animated ? 0.6 + 0.4 * Math.sin(t * 3 + p.phase) : 1;
                const sizeK = skin.animated ? 0.78 + 0.34 * Math.abs(Math.sin(t * 2.4 + p.phase)) : 1;
                traceStar5Path(p.x, p.y, p.rad * sizeK, p.rad * 0.44 * sizeK, -Math.PI / 2 + i + (skin.animated ? t * 0.35 : 0));
                ctx.fillStyle = hexToRgba(p.color, skin.animated ? Math.max(0.35, 0.55 + 0.45 * twinkle) : 0.85);
                ctx.fill();
                if (skin.animated) {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.rad * 0.26, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.55 + 0.4 * Math.abs(twinkle)})`;
                    ctx.fill();
                }
            });
            if (skin.animated) {
                // Падающая звезда, пересекающая яблоко.
                const prog = (t * 0.38) % 1;
                const sx = cx - r * 0.85 + prog * r * 1.7;
                const sy = cy - r * 0.6 + prog * r * 0.55;
                const trail = ctx.createLinearGradient(sx - r * 0.45, sy - r * 0.15, sx, sy);
                trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
                trail.addColorStop(1, hexToRgba(accent, 0.95));
                ctx.strokeStyle = trail;
                ctx.lineWidth = r * 0.05;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(sx - r * 0.45, sy - r * 0.15);
                ctx.lineTo(sx, sy);
                ctx.stroke();
                traceStar4Path(sx, sy, r * 0.13, r * 0.04);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                ctx.fill();
            }
            break;
        }
        case 'hearts': {
            for (let i = 0; i < 9; i++) {
                const angle = skinNoise(i * 3.7 + 0.4) * Math.PI * 2;
                const dist = Math.sqrt(skinNoise(i * 5.1 + 2.6)) * r * 0.95;
                const x = cx + Math.cos(angle) * dist;
                const floatY = skin.animated ? Math.sin(t * 2.2 + i * 1.2) * r * 0.08 : 0;
                const y = cy + Math.sin(angle) * dist + floatY;
                const sz = r * (0.12 + 0.07 * skinNoise(i + 3)) * (skin.animated ? 0.82 + 0.22 * Math.sin(t * 3.2 + i * 1.3) : 1);
                traceHeartPath(x, y, sz);
                ctx.fillStyle = hexToRgba(i % 3 === 0 ? accent2 : accent, 0.78);
                ctx.fill();
                if (skin.animated) {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
                    ctx.lineWidth = r * 0.026;
                    ctx.stroke();
                }
            }
            if (skin.animated) {
                // Всплывающие сердца.
                for (let k = 0; k < 3; k++) {
                    const prog = ((t * 0.28 + k / 3) % 1 + 1) % 1;
                    const x = cx + Math.sin(prog * 6.2 + k * 2.1) * r * 0.38;
                    const y = cy + r * 0.92 - prog * r * 1.84;
                    const sz = r * 0.14 * (0.65 + 0.35 * Math.sin(prog * Math.PI));
                    traceHeartPath(x, y, sz);
                    ctx.fillStyle = hexToRgba(k % 2 === 0 ? accent : accent2, Math.sin(prog * Math.PI) * 0.62);
                    ctx.fill();
                }
            }
            break;
        }
        case 'moon': {
            if (skin.animated) {
                const haloPulse = 0.75 + 0.25 * Math.sin(t * 2.2);
                const halo = ctx.createRadialGradient(cx + r * 0.16, cy - r * 0.1, r * 0.08, cx + r * 0.16, cy - r * 0.1, r * 0.9);
                halo.addColorStop(0, hexToRgba(accent, 0.42 * haloPulse));
                halo.addColorStop(0.55, hexToRgba(skin.glow || accent2, 0.2 * haloPulse));
                halo.addColorStop(1, hexToRgba(accent, 0));
                ctx.fillStyle = halo;
                ctx.fillRect(left, top, size, size);
            }
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(skin.animated ? Math.sin(t * 0.8) * 0.16 : 0);
            const moonBob = skin.animated ? Math.sin(t * 1.9) * r * 0.035 : 0;
            if (skin.animated) {
                ctx.shadowColor = hexToRgba(accent, 0.85);
                ctx.shadowBlur = r * 0.28;
            }
            ctx.beginPath();
            ctx.arc(r * 0.14, -r * 0.08 + moonBob, r * 0.56, 0, Math.PI * 2);
            ctx.arc(r * 0.4, -r * 0.22 + moonBob, r * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(accent, 0.9);
            ctx.fill('evenodd');
            ctx.restore();
            for (let i = 0; i < 8; i++) {
                const baseAngle = skinNoise(i * 5.3 + 1.2) * Math.PI * 2;
                const orbit = skin.animated ? baseAngle + t * (i % 2 === 0 ? 0.42 : -0.34) : baseAngle;
                const dist = Math.sqrt(skinNoise(i * 2.9 + 3.1)) * r * (skin.animated ? 0.84 + 0.1 * Math.sin(t * 1.7 + i) : 0.9);
                const x = cx + Math.cos(orbit) * dist;
                const y = cy + Math.sin(orbit) * dist;
                const twinkle = skin.animated ? Math.abs(Math.sin(t * 2.7 + i * 1.4)) : Math.max(0.3, 0.65 + 0.35 * Math.sin(t * 2.4 + i));
                const starSize = r * (skin.animated ? 0.065 + 0.04 * twinkle : 0.075);
                traceStar4Path(x, y, starSize, starSize * 0.32, skin.animated ? t * 0.7 + i : -Math.PI / 2);
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent2 : accent, 0.45 + 0.5 * twinkle);
                ctx.fill();
                if (skin.animated) {
                    ctx.beginPath();
                    ctx.arc(x, y, starSize * 0.28, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
                    ctx.fill();
                }
            }
            break;
        }
        case 'lightning': {
            const flick = skin.animated ? 0.62 + 0.38 * Math.pow(Math.abs(Math.sin(t * 7.3)), 0.6) : 1;
            const jitter = skin.animated ? Math.sin(t * 23) * r * 0.04 : 0;
            ctx.save();
            ctx.shadowColor = hexToRgba(skin.glow || accent2, 0.95);
            ctx.shadowBlur = r * 0.38 * flick;
            const bolt: [number, number][] = [
                [0.2, -1.0], [-0.12, -0.3], [0.16, -0.24], [-0.1, 0.35], [0.12, 0.38], [-0.2, 1.0]
            ];
            const boltPath = (points: [number, number][], ox = 0, oy = 0) => {
                ctx.beginPath();
                points.forEach(([bx, by], index) => {
                    const x = cx + bx * r + ox;
                    const y = cy + by * r + oy;
                    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                });
            };
            boltPath(bolt, jitter, 0);
            ctx.strokeStyle = hexToRgba(accent, 0.95 * flick);
            ctx.lineWidth = r * 0.17;
            ctx.stroke();
            if (skin.animated) {
                // Ветвящиеся молнии, вспыхивающие в такт грому.
                const branches: [number, number][][] = [
                    [[0.16, -0.24], [0.5, -0.12], [0.38, 0.12], [0.64, 0.28]],
                    [[-0.1, 0.35], [-0.48, 0.42], [-0.34, 0.64], [-0.6, 0.8]],
                    [[-0.12, -0.3], [-0.48, -0.42], [-0.32, -0.6]]
                ];
                branches.forEach((branch, idx) => {
                    const bp = 0.3 + 0.7 * Math.pow(Math.abs(Math.sin(t * 5.6 + idx * 2.2)), 2);
                    ctx.beginPath();
                    branch.forEach(([bx, by], i) => {
                        const jx = Math.sin(t * 19 + idx * 3 + i) * r * 0.025;
                        const x = cx + bx * r + jx;
                        const y = cy + by * r;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.strokeStyle = hexToRgba(idx % 2 === 0 ? accent : accent2, 0.85 * bp * flick);
                    ctx.lineWidth = r * 0.065;
                    ctx.stroke();
                });
            }
            ctx.shadowBlur = 0;
            boltPath(bolt, jitter, 0);
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.72 + 0.24 * flick})`;
            ctx.lineWidth = r * 0.055;
            ctx.stroke();
            ctx.restore();
            if (skin.animated) {
                for (let i = 0; i < 5; i++) {
                    const angle = i * 1.31 + t * 0.6;
                    const dist = r * (0.66 + 0.16 * Math.sin(t * 3 + i * 2));
                    const sx = cx + Math.cos(angle) * dist;
                    const sy = cy + Math.sin(angle) * dist;
                    const twinkle = 0.5 + 0.5 * Math.abs(Math.sin(t * 8 + i * 1.8));
                    const rad = r * (0.06 + 0.055 * twinkle);
                    traceStar4Path(sx, sy, rad, rad * 0.32);
                    ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.5 + 0.5 * twinkle);
                    ctx.fill();
                }
            }
            break;
        }
        case 'pixel': {
            const px = r * 0.36;
            for (let row = -2; row <= 2; row++) {
                for (let col = -2; col <= 2; col++) {
                    if (skinNoise(row * 7.3 + col * 3.1 + 1) < 0.42) continue;
                    const x = cx + col * px - px * 0.42;
                    const y = cy + row * px - px * 0.42;
                    ctx.fillStyle = hexToRgba((row + col) % 2 === 0 ? accent : accent2, 0.55);
                    ctx.fillRect(x, y, px * 0.84, px * 0.84);
                }
            }
            break;
        }
        case 'crystal': {
            const facets: [number, number][][] = [
                [[-0.8, -0.3], [-0.15, -0.85], [-0.05, -0.1]],
                [[0.1, -0.75], [0.8, -0.2], [0.15, -0.05]],
                [[-0.75, 0.15], [-0.1, 0.0], [-0.35, 0.75]],
                [[0.05, 0.05], [0.75, 0.2], [0.3, 0.8]],
                [[-0.25, -0.1], [0.2, -0.2], [0.0, 0.32]]
            ];
            const animated = !!skin.animated;
            facets.forEach((facet, index) => {
                const shimmer = animated ? 0.5 + 0.5 * Math.sin(t * 3.2 + index * 1.35) : 0.5;
                ctx.beginPath();
                facet.forEach(([fx, fy], i) => {
                    const scale = animated ? 1 + 0.04 * Math.sin(t * 2.2 + index) : 1;
                    const x = cx + fx * r * scale;
                    const y = cy + fy * r * scale;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                });
                ctx.closePath();
                ctx.fillStyle = hexToRgba(index % 2 === 0 ? '#ffffff' : accent, 0.15 + 0.3 * shimmer);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent2, animated ? 0.6 + 0.4 * shimmer : 0.8);
                ctx.lineWidth = r * (animated ? 0.03 + 0.02 * shimmer : 0.035);
                ctx.stroke();
                if (animated) {
                    const inner = facet[2];
                    const gx = cx + inner[0] * r;
                    const gy = cy + inner[1] * r;
                    traceStar4Path(gx, gy, r * 0.07 * (0.6 + 0.7 * shimmer), r * 0.02 * (0.6 + 0.7 * shimmer));
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.55 * shimmer})`;
                    ctx.fill();
                }
            });
            if (animated) {
                // Парящие снежинки и морозное сияние.
                const core = ctx.createRadialGradient(cx, cy, r * 0.02, cx, cy, r * 0.7);
                core.addColorStop(0, `rgba(255, 255, 255, ${0.18 + 0.12 * Math.sin(t * 2.6)})`);
                core.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = core;
                ctx.fillRect(left, top, size, size);
                for (let i = 0; i < 4; i++) {
                    const angle = t * (i % 2 === 0 ? 0.6 : -0.45) + i * Math.PI / 2 + 0.4;
                    const dist = r * (0.56 + 0.08 * Math.sin(t * 2 + i));
                    const fx = cx + Math.cos(angle) * dist;
                    const fy = cy + Math.sin(angle) * dist;
                    const sizeK = r * (0.13 + 0.035 * Math.sin(t * 3 + i * 1.7));
                    drawSnowflake(fx, fy, sizeK, i % 2 === 0 ? '#ffffff' : accent, 0.85, t * 0.9 + i);
                }
            }
            break;
        }
        case 'neon': {
            ctx.fillStyle = hexToRgba(skin.deep, 0.42);
            ctx.fillRect(left, top, size, size);
            ctx.save();
            ctx.shadowColor = hexToRgba(skin.glow || accent2, 0.95);
            ctx.shadowBlur = r * 0.3;
            ctx.lineWidth = r * 0.07;
            ctx.strokeStyle = hexToRgba(accent, 0.9);
            for (const offset of [-0.45, 0, 0.45]) {
                ctx.beginPath();
                ctx.moveTo(left, cy + offset * r - r * 0.35);
                ctx.lineTo(cx + r * 0.35, cy + offset * r);
                ctx.lineTo(cx + pad, cy + offset * r + r * 0.45);
                ctx.stroke();
            }
            ctx.strokeStyle = hexToRgba(accent2, 0.85);
            for (const offset of [-0.7, 0.7]) {
                ctx.beginPath();
                ctx.moveTo(cx + offset * r, top);
                ctx.lineTo(cx + offset * r + r * 0.18, cy);
                ctx.lineTo(cx + offset * r, top + size);
                ctx.stroke();
            }
            ctx.restore();
            break;
        }
        case 'flame': {
            const flick = skin.animated ? t * 6.4 : 0;
            const legendary = isLegendary(skin);
            const animated = !!skin.animated;
            if (animated) {
                const heat = ctx.createRadialGradient(cx, cy + r * 0.85, r * 0.05, cx, cy + r * 0.85, r * 0.8);
                heat.addColorStop(0, hexToRgba(accent, 0.3));
                heat.addColorStop(1, hexToRgba(accent, 0));
                ctx.fillStyle = heat;
                ctx.fillRect(left, top, size, size);
            }
            const flameCount = legendary ? 5 : (animated ? 4 : 3);
            const layers = animated ? 3 : 2;
            const layerColors = [accent2, accent, '#fff7cc'];
            const layerAlphas = [0.44, 0.6, 0.72];
            for (let layer = 0; layer < layers; layer++) {
                const color = layerColors[layer];
                const widthScale = animated ? 1 - layer * 0.27 : 1;
                const heightScale = animated ? 1 - layer * 0.15 : 1;
                for (let i = 0; i < flameCount; i++) {
                    const edge = Math.abs(i - (flameCount - 1) / 2);
                    const bx = cx + (i - (flameCount - 1) / 2) * r * (legendary ? 0.36 : 0.4);
                    const baseY = cy + r * 0.9;
                    const h = r * (1.16 + 0.26 * Math.sin(flick + i * 2.1) - edge * 0.07) * heightScale;
                    const sway = Math.sin(flick * 0.8 + i * 1.7 + layer * 0.5) * r * (0.16 + layer * 0.02);
                    const bw = r * 0.3 * widthScale;
                    ctx.beginPath();
                    ctx.moveTo(bx - bw, baseY);
                    ctx.bezierCurveTo(bx - bw * 1.4, baseY - h * 0.45, bx - bw * 0.34 + sway, baseY - h * 0.7, bx + sway * 0.6, baseY - h);
                    ctx.bezierCurveTo(bx + bw * 0.74 + sway, baseY - h * 0.65, bx + bw * 1.4, baseY - h * 0.4, bx + bw, baseY);
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(color, layerAlphas[layer] * (animated ? 1 : 1));
                    ctx.fill();
                }
            }
            if (legendary) {
                // Огненные крылья Феникса.
                for (const sgn of [-1, 1]) {
                    const flap = Math.sin(flick * 0.85 + sgn) * r * 0.12;
                    ctx.beginPath();
                    ctx.moveTo(cx + sgn * r * 0.55, cy + r * 0.38);
                    ctx.quadraticCurveTo(cx + sgn * r * 1.25, cy - r * 0.05 + flap, cx + sgn * r * 1.05, cy - r * 0.85 + flap);
                    ctx.quadraticCurveTo(cx + sgn * r * 0.8, cy - r * 0.42, cx + sgn * r * 0.5, cy + r * 0.08);
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(accent2, 0.42);
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(accent, 0.7);
                    ctx.lineWidth = r * 0.05;
                    ctx.stroke();
                }
            }
            if (animated) {
                // Взлетающие искры-угольки.
                const embers = legendary ? 10 : 6;
                for (let i = 0; i < embers; i++) {
                    const prog = ((t * (0.5 + (i % 3) * 0.13) + i * 0.37) % 1 + 1) % 1;
                    const ex = cx + (skinNoise(i * 3.7 + 1) - 0.5) * r * 1.5 + Math.sin(t * 3 + i * 2) * r * 0.1;
                    const ey = cy + r * 0.86 - prog * r * 2.05;
                    const alpha = Math.sin(prog * Math.PI) * 0.9;
                    const sz = r * (0.05 + 0.035 * skinNoise(i + 2)) * (1 - prog * 0.35);
                    ctx.beginPath();
                    ctx.arc(ex, ey, sz, 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(i % 3 === 0 ? '#fff7cc' : accent, alpha);
                    ctx.fill();
                }
            }
            break;
        }
        case 'volcano': {
            const animated = !!skin.animated;
            ctx.fillStyle = hexToRgba(skin.deep, 0.42 + (animated ? 0.08 * Math.sin(t * 2.4) : 0));
            ctx.fillRect(left, top, size, size);
            ctx.save();
            ctx.shadowColor = hexToRgba(skin.glow || accent2, 0.92);
            ctx.shadowBlur = r * (animated ? 0.3 + 0.12 * Math.sin(t * 4.2) : 0.3);
            for (let i = 0; i < 3; i++) {
                const pulse = animated ? 0.62 + 0.38 * Math.sin(t * 4.2 + i * 1.9) : 1;
                const jag = animated ? Math.sin(t * 9 + i * 3) * r * 0.035 : 0;
                const ox = cx + (i - 1) * r * 0.46;
                ctx.beginPath();
                ctx.moveTo(ox + jag, top);
                ctx.lineTo(ox + r * 0.2 - jag, cy - r * 0.35);
                ctx.lineTo(ox - r * 0.14 + jag, cy - r * 0.05);
                ctx.lineTo(ox + r * 0.18 - jag, cy + r * 0.35);
                ctx.lineTo(ox - r * 0.05 + jag, cy + pad);
                ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accent : accent2, animated ? 0.5 + 0.45 * pulse : 0.9);
                ctx.lineWidth = r * (animated ? 0.06 + 0.045 * pulse : 0.085);
                ctx.stroke();
                if (animated) {
                    ctx.shadowBlur = 0;
                    ctx.beginPath();
                    ctx.moveTo(ox + jag, top);
                    ctx.lineTo(ox + r * 0.2 - jag, cy - r * 0.35);
                    ctx.lineTo(ox - r * 0.14 + jag, cy - r * 0.05);
                    ctx.lineTo(ox + r * 0.18 - jag, cy + r * 0.35);
                    ctx.lineTo(ox - r * 0.05 + jag, cy + pad);
                    ctx.strokeStyle = `rgba(255, 249, 214, ${0.35 + 0.55 * pulse})`;
                    ctx.lineWidth = r * 0.028;
                    ctx.stroke();
                    ctx.shadowBlur = r * (0.3 + 0.12 * Math.sin(t * 4.2));
                }
            }
            ctx.restore();
            for (let i = 0; i < 5; i++) {
                const x = cx + (skinNoise(i * 3.3 + 1) - 0.5) * r * 1.4;
                const y = cy + (skinNoise(i * 4.7 + 2) - 0.5) * r * 1.2;
                const pool = animated ? 0.7 + 0.3 * Math.sin(t * 3.6 + i * 1.3) : 1;
                ctx.beginPath();
                ctx.arc(x, y, r * 0.14 * pool, 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(accent2, 0.16 * pool);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(x, y, r * (0.06 + 0.02 * pool), 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(accent, 0.7 + 0.25 * pool);
                ctx.fill();
            }
            if (animated) {
                // Фейерверк вулканических искр.
                for (let k = 0; k < 8; k++) {
                    const prog = ((t * (0.55 + (k % 3) * 0.14) + k * 0.31) % 1 + 1) % 1;
                    const sx = cx + (skinNoise(k * 5.1 + 2) - 0.5) * r * 1.15 + Math.sin(t * 4 + k) * r * 0.1;
                    const sy = cy + r * 0.95 - prog * r * 1.95;
                    const alpha = Math.sin(prog * Math.PI) * 0.95;
                    const sz = r * (0.075 + 0.02 * skinNoise(k + 5)) * (1 - prog * 0.35);
                    if (k % 2 === 0) {
                        traceStar4Path(sx, sy, sz, sz * 0.34, t * 2 + k);
                        ctx.fillStyle = hexToRgba(k % 3 === 0 ? accent2 : accent, alpha);
                        ctx.fill();
                    } else {
                        ctx.beginPath();
                        ctx.arc(sx, sy, sz * 0.55, 0, Math.PI * 2);
                        ctx.fillStyle = hexToRgba(accent, alpha);
                        ctx.fill();
                    }
                }
            }
            break;
        }
        case 'holo': {
            const animated = !!skin.animated;
            ctx.fillStyle = animated ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.16)';
            ctx.fillRect(left, top, size, size);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-0.55 + (animated ? Math.sin(t * 0.8) * 0.22 : 0));
            for (let i = -6; i <= 6; i++) {
                const hue = (((i * 44 + (animated ? t * 115 : t * 62)) % 360) + 360) % 360;
                const shift = Math.sin(t * 1.8 + i * 0.9) * r * 0.14;
                const bandW = r * (animated ? 0.34 : 0.42);
                ctx.fillStyle = `hsla(${hue}, 95%, 72%, ${animated ? 0.28 + 0.09 * Math.sin(t * 3 + i) : 0.32})`;
                ctx.fillRect(i * r * 0.42 + shift, -pad * 1.4, bandW, pad * 2.8);
                if (animated) {
                    ctx.fillStyle = `hsla(${(hue + 50) % 360}, 100%, 90%, ${0.2 + 0.18 * Math.sin(t * 4 + i * 1.3)})`;
                    ctx.fillRect(i * r * 0.42 + shift + bandW * 0.4, -pad * 1.4, r * 0.055, pad * 2.8);
                }
            }
            ctx.restore();
            if (animated) {
                // Голографические грани и бегущая сканирующая полоса.
                const shards: [number, number][][] = [
                    [[-0.8, -0.55], [-0.2, -0.86], [-0.36, -0.2]],
                    [[-0.1, -0.78], [0.68, -0.48], [0.14, -0.18]],
                    [[-0.72, 0.08], [-0.14, -0.08], [-0.42, 0.62]],
                    [[0.0, 0.04], [0.74, 0.02], [0.34, 0.72]],
                    [[-0.4, 0.62], [0.18, 0.42], [0.0, 0.92]]
                ];
                shards.forEach((shard, index) => {
                    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + index * 1.4);
                    ctx.beginPath();
                    shard.forEach(([sx, sy], i) => {
                        const x = cx + sx * r;
                        const y = cy + sy * r;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    });
                    ctx.closePath();
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + 0.2 * pulse})`;
                    ctx.fill();
                    ctx.strokeStyle = `hsla(${(t * 100 + index * 70) % 360}, 100%, 84%, ${0.35 + 0.45 * pulse})`;
                    ctx.lineWidth = r * 0.03;
                    ctx.stroke();
                });
                const scanY = top + ((t * 0.36) % 1) * size;
                const scan = ctx.createLinearGradient(0, scanY - r * 0.12, 0, scanY + r * 0.12);
                scan.addColorStop(0, 'rgba(255, 255, 255, 0)');
                scan.addColorStop(0.5, hexToRgba(accent2, 0.48));
                scan.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = scan;
                ctx.fillRect(left, scanY - r * 0.12, size, r * 0.24);
                for (let i = 0; i < 6; i++) {
                    const sx = cx + (skinNoise(i * 4.1 + 1.3) - 0.5) * r * 1.45;
                    const sy = cy + (skinNoise(i * 6.7 + 2.2) - 0.5) * r * 1.35;
                    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.5 + i * 1.7));
                    traceStar4Path(sx, sy, r * 0.085 * (0.6 + 0.6 * twinkle), r * 0.026 * (0.6 + 0.6 * twinkle), t + i);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.6 * twinkle})`;
                    ctx.fill();
                }
            }
            break;
        }
        case 'aurora': {
            const animated = !!skin.animated;
            ctx.fillStyle = hexToRgba(skin.deep, animated ? 0.46 : 0.35);
            ctx.fillRect(left, top, size, size);
            const bands = animated ? 5 : 3;
            const palette = [accent, accent2, skin.light, accent, accent2];
            for (let band = 0; band < bands; band++) {
                const yOffset = cy - r * (animated ? 0.52 : 0.45) + band * r * (animated ? 0.26 : 0.45);
                const grad = ctx.createLinearGradient(left, top, left + size, top + size);
                grad.addColorStop(0, hexToRgba(palette[band % palette.length], animated ? 0.5 : 0.42));
                grad.addColorStop(0.5, hexToRgba(palette[(band + 1) % palette.length], animated ? 0.46 : 0.38));
                grad.addColorStop(1, hexToRgba(skin.light, 0.25));
                const wavePath = () => {
                    ctx.beginPath();
                    for (let i = 0; i <= 24; i++) {
                        const x = left + size * i / 24;
                        const y = yOffset
                            + Math.sin(i * 0.55 + t * (animated ? 1.8 : 1.4) + band * 1.25) * r * (animated ? 0.18 : 0.22)
                            + (animated ? Math.sin(i * 1.1 - t * 2.3 + band * 0.7) * r * 0.07 : 0);
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                };
                ctx.save();
                if (animated) {
                    ctx.shadowColor = hexToRgba(skin.glow || accent, 0.85);
                    ctx.shadowBlur = r * 0.2;
                }
                wavePath();
                ctx.strokeStyle = grad;
                ctx.lineWidth = r * (animated ? 0.17 + 0.035 * Math.sin(t * 2 + band) : 0.28);
                ctx.stroke();
                if (animated) {
                    ctx.shadowBlur = 0;
                    wavePath();
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
                    ctx.lineWidth = r * 0.035;
                    ctx.stroke();
                }
                ctx.restore();
            }
            if (animated) {
                // Звёздная пыль и всплывающие снежинки-искры.
                for (let i = 0; i < 14; i++) {
                    const prog = ((t * (0.16 + (i % 4) * 0.035) + i * 0.173) % 1 + 1) % 1;
                    const sx = left + skinNoise(i * 3.1 + 0.7) * size;
                    const sy = top + size - prog * size;
                    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 1.5));
                    const rad = r * (0.04 + 0.035 * twinkle);
                    if (i % 3 === 0) {
                        traceStar4Path(sx, sy, rad * 1.3, rad * 0.4, t * 0.8 + i);
                        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.55 * twinkle})`;
                        ctx.fill();
                    } else {
                        ctx.beginPath();
                        ctx.arc(sx, sy, rad * 0.45, 0, Math.PI * 2);
                        ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.35 + 0.55 * twinkle);
                        ctx.fill();
                    }
                }
            }
            break;
        }
        default:
            break;
    }
    ctx.restore();
}

// Анимированные эффекты редких и легендарных яблок
function drawApplePrestigeAura(skin: AppleSkinDef, cx: number, cy: number, r: number, t: number, accent: string, accent2: string): void {
    const legendary = isLegendary(skin);
    const rayCount = legendary ? 8 : 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (legendary ? 0.45 : 0.3));
    ctx.lineCap = 'round';
    for (let i = 0; i < rayCount; i++) {
        const angle = i * Math.PI * 2 / rayCount;
        const pulse = 0.72 + 0.28 * Math.sin(t * 3.1 + i * 1.4);
        const start = r * 1.08;
        const end = r * (legendary ? 1.5 + (i % 2) * 0.1 : 1.34) * pulse;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * start, Math.sin(angle) * start);
        ctx.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
        ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accent : accent2, legendary ? 0.55 : 0.38);
        ctx.lineWidth = r * (legendary ? (i % 2 === 0 ? 0.09 : 0.055) : 0.05);
        ctx.stroke();
    }
    ctx.restore();
}

function drawAppleSheen(skin: AppleSkinDef, cx: number, cy: number, r: number, t: number, accent: string): void {
    const legendary = isLegendary(skin);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.55);
    const bands = legendary ? 2 : 1;
    for (let b = 0; b < bands; b++) {
        const phase = ((t * (legendary ? 0.42 : 0.32) + b * 0.5) % 1 + 1) % 1;
        const x = -r * 1.5 + phase * r * 3;
        const grad = ctx.createLinearGradient(x - r * 0.34, 0, x + r * 0.34, 0);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.5, hexToRgba(accent, legendary ? 0.52 : 0.4));
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - r * 0.34, -r * 1.5, r * 0.68, r * 3);
    }
    ctx.restore();
}

function drawApplePrestigeFx(skin: AppleSkinDef, cx: number, cy: number, r: number, t: number, accent: string, accent2: string): void {
    const legendary = isLegendary(skin);
    const glow = skin.glow || accent2;
    ctx.save();
    ctx.translate(cx, cy);

    // Вращающиеся пунктирные кольца-ореолы
    const rings: [number, number, number, number][] = legendary
        ? [[1.29, 1.0, 0.62, 0.13], [1.44, -0.7, 0.44, 0.09]]
        : [[1.29, 0.85, 0.5, 0.11]];
    rings.forEach(([radiusK, speed, alpha, dashK], index) => {
        ctx.save();
        ctx.rotate(t * speed);
        ctx.beginPath();
        ctx.arc(0, 0, r * radiusK, 0, Math.PI * 2);
        ctx.setLineDash([r * dashK * 2.5, r * dashK * 1.6]);
        ctx.lineDashOffset = (index % 2 === 0 ? 1 : -1) * t * r * 0.9;
        ctx.strokeStyle = hexToRgba(index === 0 ? accent : glow, alpha);
        ctx.lineWidth = Math.max(1, r * (index === 0 ? 0.045 : 0.035));
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
    });

    // Орбитальные искры вокруг яблока
    const count = legendary ? 6 : 4;
    for (let i = 0; i < count; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const angle = t * (legendary ? 0.95 : 0.8) * dir + i * Math.PI * 2 / count;
        const orbit = r * (legendary ? (i % 2 === 0 ? 1.3 : 1.44) : 1.29);
        const x = Math.cos(angle) * orbit;
        const y = Math.sin(angle) * orbit * 0.94;
        const twinkle = 0.55 + 0.45 * Math.abs(Math.sin(t * 3.1 + i * 1.9));
        const rad = r * (legendary ? (i % 3 === 0 ? 0.115 : 0.078) : 0.068) * (0.72 + 0.42 * twinkle);
        ctx.beginPath();
        ctx.arc(x, y, rad * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(glow, 0.3 * twinkle);
        ctx.fill();
        traceStar4Path(x, y, rad, rad * 0.32);
        ctx.fillStyle = hexToRgba(i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? accent : accent2), 0.55 + 0.45 * twinkle);
        ctx.fill();
    }
    ctx.restore();

    // У легендарных над яблоком парит маленькая сияющая корона из искр
    if (legendary) {
        const crownY = cy - r * 1.22 + Math.sin(t * 2.2) * r * 0.05;
        const crownAlpha = 0.6 + 0.4 * Math.sin(t * 3.4);
        for (let i = -1; i <= 1; i++) {
            const sx = cx + i * r * 0.22;
            const sy = crownY - (i === 0 ? r * 0.14 : 0);
            const rad = r * (i === 0 ? 0.1 : 0.07) * (0.8 + 0.3 * crownAlpha);
            traceStar4Path(sx, sy, rad, rad * 0.32);
            ctx.fillStyle = hexToRgba(i === 0 ? '#ffffff' : accent, 0.55 + 0.45 * crownAlpha);
            ctx.fill();
        }
    }
}

// Реалистичное яблоко с поддержкой скинов
function drawAppleAt(apple, now: number = performance.now(), skin: AppleSkinDef = getAppleSkin()): void {
    const cx = apple.x * renderCell + renderCell / 2;
    const cy = apple.y * renderCell + renderCell / 2;
    const r = renderCell * 0.34;
    const t = now / 1000;
    const accent = skin.accent;
    const accent2 = skin.accent2 || skin.accent;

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

    // Цветное свечение вокруг яблока
    if (skin.glow) {
        const pulse = skin.animated ? 0.75 + 0.25 * Math.sin(t * 2.6) : 0.85;
        const aura = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.85);
        aura.addColorStop(0, hexToRgba(skin.glow, 0.5 * pulse));
        aura.addColorStop(0.6, hexToRgba(skin.glow, 0.16 * pulse));
        aura.addColorStop(1, hexToRgba(skin.glow, 0));
        ctx.save();
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Лучи и ореол редких и легендарных скинов
    if (isRareOrLegendary(skin)) drawApplePrestigeAura(skin, cx, cy, r, t, accent, accent2);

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
    bodyGrad.addColorStop(0, skin.light);
    bodyGrad.addColorStop(0.25, skin.main);
    bodyGrad.addColorStop(0.6, skin.dark);
    bodyGrad.addColorStop(0.86, skin.deep);
    bodyGrad.addColorStop(1, skin.outline);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Внутренние детали, обрезанные по силуэту
    ctx.save();
    applePath();
    ctx.clip();

    // Боковые полосы-переходы оттенка
    const streaks = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    streaks.addColorStop(0, hexToRgba(skin.light, 0.26));
    streaks.addColorStop(0.45, hexToRgba(skin.main, 0));
    streaks.addColorStop(1, hexToRgba(skin.outline, 0.38));
    ctx.fillStyle = streaks;
    ctx.fillRect(cx - r * 1.3, cy - r * 1.2, r * 2.6, r * 2.6);

    // Отражённый свет снизу
    const refl = ctx.createRadialGradient(
        cx + r * 0.25, cy + r * 0.72, r * 0.05,
        cx + r * 0.25, cy + r * 0.72, r * 0.6
    );
    refl.addColorStop(0, hexToRgba(skin.light, 0.42));
    refl.addColorStop(1, hexToRgba(skin.light, 0));
    ctx.fillStyle = refl;
    ctx.fillRect(cx - r * 1.3, cy - r * 1.2, r * 2.6, r * 2.6);

    // Узор скина
    drawApplePattern(skin, cx, cy, r, t, accent, accent2);

    // Бегущий блик по поверхности у редких и легендарных
    if (isRareOrLegendary(skin)) drawAppleSheen(skin, cx, cy, r, t, accent);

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
    dimple.addColorStop(0, hexToRgba(skin.outline, 0.68));
    dimple.addColorStop(1, hexToRgba(skin.outline, 0));
    ctx.fillStyle = dimple;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.68, r * 0.4, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Контур
    applePath();
    ctx.lineWidth = r * 0.045;
    ctx.strokeStyle = hexToRgba(skin.outline, 0.62);
    ctx.stroke();

    // Плодоножка
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = skin.stem;
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.64);
    ctx.quadraticCurveTo(cx + r * 0.1, cy - r * 0.92, cx + r * 0.28, cy - r * 1.02);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(skin.light, 0.55);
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
    leafGrad.addColorStop(0, skin.leafA);
    leafGrad.addColorStop(0.5, skin.leafB);
    leafGrad.addColorStop(1, skin.leafC);
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(leafLen * 0.3, -leafW * 1.5, leafLen * 0.75, -leafW * 1.2, leafLen, 0);
    ctx.bezierCurveTo(leafLen * 0.75, leafW * 0.95, leafLen * 0.3, leafW * 1.0, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexToRgba(skin.leafOutline, 0.7);
    ctx.lineWidth = r * 0.03;
    ctx.stroke();
    // Прожилка листа
    ctx.strokeStyle = hexToRgba(skin.leafVein, 0.6);
    ctx.lineWidth = r * 0.028;
    ctx.beginPath();
    ctx.moveTo(leafLen * 0.08, 0);
    ctx.quadraticCurveTo(leafLen * 0.5, -leafW * 0.1, leafLen * 0.88, -leafW * 0.06);
    ctx.stroke();
    ctx.restore();

    // Анимированные кольца и орбитальные искры редких и легендарных
    if (isRareOrLegendary(skin)) drawApplePrestigeFx(skin, cx, cy, r, t, accent, accent2);

    // Искры вокруг яблока
    if (skin.sparkle) {
        const sparks: [number, number, number][] = [
            [-0.92, -0.58, 0.085],
            [0.86, -0.82, 0.07],
            [0.98, 0.3, 0.06],
            [-0.78, 0.72, 0.065]
        ];
        sparks.forEach(([sx, sy, size], index) => {
            const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.6 + index * 1.5));
            const rad = r * size * (0.7 + 0.5 * pulse);
            traceStar4Path(cx + sx * r, cy + sy * r, rad, rad * 0.3);
            ctx.fillStyle = hexToRgba(index % 2 === 0 ? accent2 : accent, 0.9 * pulse);
            ctx.fill();
        });
    }
}

function drawApplePreview(target: HTMLCanvasElement, skin: AppleSkinDef, now: number = performance.now()): void {
    const pctx = target.getContext('2d');
    if (!pctx) return;
    const prevCtx = ctx;
    const prevCell = renderCell;
    ctx = pctx;
    renderCell = target.width;
    pctx.clearRect(0, 0, target.width, target.height);
    const bg = pctx.createRadialGradient(target.width / 2, target.height / 2, 2, target.width / 2, target.height / 2, target.width / 2);
    bg.addColorStop(0, 'rgba(255,255,255,0.14)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    pctx.fillStyle = bg;
    pctx.fillRect(0, 0, target.width, target.height);
    drawAppleAt({ x: 0, y: 0 }, now, skin);
    ctx = prevCtx;
    renderCell = prevCell;
}

function drawApples() {
    const now = performance.now();
    const skin = getAppleSkin(selectedAppleSkin);
    for (const apple of apples) {
        drawAppleAt(apple, now, skin);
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

interface SnakeFrame {
    x: number;
    y: number;
    tx: number;
    ty: number;
    nx: number;
    ny: number;
    ang: number;
}

function buildSnakeFrames(pts: { x: number; y: number }[], dir: Direction): SnakeFrame[] {
    const n = pts.length;
    const fallback = DIR_VECTORS[dir] || [1, 0];
    return pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        let tx = b.x - a.x;
        let ty = b.y - a.y;
        const len = Math.hypot(tx, ty);
        if (len < 0.001) {
            tx = fallback[0];
            ty = fallback[1];
        } else {
            tx /= len;
            ty /= len;
        }
        return { x: p.x, y: p.y, tx, ty, nx: -ty, ny: tx, ang: Math.atan2(ty, tx) };
    });
}

function snakeAt(f: SnakeFrame, along: number, side: number): { x: number; y: number } {
    return {
        x: f.x + f.tx * along + f.nx * side,
        y: f.y + f.ty * along + f.ny * side
    };
}

function drawSnakePattern(skin: SnakeSkinDef, pts: { x: number; y: number }[], thickness: number, dir: Direction, t: number): void {
    const pattern = skin.pattern;
    if (!pattern || pattern === 'classic' || !pts.length) return;
    const accent = skin.accent;
    const accent2 = skin.accent2 || accent;
    const cell = renderCell;
    const n = pts.length;
    const frames = buildSnakeFrames(pts, dir);
    const at = snakeAt;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Обычные скины выглядят проще: узор полупрозрачный и без свечения.
    if (skin.rarity === 'common') ctx.globalAlpha = 0.62;

    switch (pattern) {
        case 'scales': {
            const animated = !!skin.animated;
            ctx.lineWidth = Math.max(1, cell * (animated ? 0.032 : 0.035));
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                for (const sgn of [-1, 1]) {
                    const shimmer = animated ? 0.5 + 0.5 * Math.sin(t * 3.4 + i * 1.15 + sgn * 0.9) : 0.5;
                    const p = at(f, (i % 2 === 0 ? -0.08 : 0.08) * cell, sgn * cell * 0.13);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, cell * (animated ? 0.15 + 0.02 * shimmer : 0.155), f.ang + 0.1, f.ang + Math.PI - 0.1);
                    if (animated) {
                        ctx.fillStyle = hexToRgba(sgn > 0 && skin.accent2 ? accent2 : accent, 0.08 + 0.26 * shimmer);
                        ctx.fill();
                    }
                    ctx.strokeStyle = hexToRgba(sgn > 0 && skin.accent2 ? accent2 : accent, animated ? 0.38 + 0.52 * shimmer : 0.6);
                    ctx.stroke();
                    if (animated && (i + (sgn > 0 ? 1 : 0)) % 3 === 0) {
                        const gx = p.x + f.nx * sgn * cell * 0.06;
                        const gy = p.y + f.ny * sgn * cell * 0.06;
                        traceStar4Path(gx, gy, cell * 0.065 * (0.5 + 0.8 * shimmer), cell * 0.02 * (0.5 + 0.8 * shimmer), t * 0.6 + i);
                        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.6 * shimmer})`;
                        ctx.fill();
                    }
                }
            }
            if (animated) {
                // Бегущий золотой блик вдоль тела.
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < n - 1; i++) {
                    const mx = (pts[i].x + pts[i + 1].x) / 2;
                    const my = (pts[i].y + pts[i + 1].y) / 2;
                    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
                }
                ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
                ctx.setLineDash([cell * 0.55, cell * 2.2]);
                ctx.lineDashOffset = -t * cell * 2.4;
                ctx.strokeStyle = hexToRgba('#fffde7', 0.72);
                ctx.lineWidth = thickness * 0.08;
                ctx.stroke();
                ctx.restore();
            }
            break;
        }
        case 'bands': {
            for (let i = 0; i < n; i += 2) {
                const f = frames[i];
                const a = at(f, 0, -thickness * 0.34);
                const b = at(f, 0, thickness * 0.34);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = hexToRgba(accent, 0.78);
                ctx.lineWidth = thickness * 0.16;
                ctx.stroke();
                if (skin.accent2 && i + 1 < n) {
                    const f2 = frames[i + 1];
                    const c = at(f2, 0, -thickness * 0.3);
                    const d = at(f2, 0, thickness * 0.3);
                    ctx.beginPath();
                    ctx.moveTo(c.x, c.y);
                    ctx.lineTo(d.x, d.y);
                    ctx.strokeStyle = hexToRgba(accent2, 0.55);
                    ctx.lineWidth = thickness * 0.07;
                    ctx.stroke();
                }
            }
            break;
        }
        case 'stripes': {
            const stripes: [number, number, string, number][] = [
                [0, 0.14, accent, 0.6],
                [-0.24, 0.06, accent2, 0.45],
                [0.24, 0.06, accent2, 0.45]
            ];
            for (const [offset, width, color, alpha] of stripes) {
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const p = at(frames[i], 0, offset * thickness);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = hexToRgba(color, alpha);
                ctx.lineWidth = thickness * width;
                ctx.stroke();
            }
            break;
        }
        case 'dots': {
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const p = at(f, 0, (i % 2 === 0 ? -1 : 1) * cell * 0.13);
                ctx.beginPath();
                ctx.arc(p.x, p.y, cell * 0.07, 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(i % 3 === 0 && skin.accent2 ? accent2 : accent, 0.85);
                ctx.fill();
            }
            break;
        }
        case 'diamonds': {
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const tip = at(f, cell * 0.17, 0);
                const right = at(f, 0, cell * 0.13);
                const back = at(f, -cell * 0.17, 0);
                const left = at(f, 0, -cell * 0.13);
                ctx.beginPath();
                ctx.moveTo(tip.x, tip.y);
                ctx.lineTo(right.x, right.y);
                ctx.lineTo(back.x, back.y);
                ctx.lineTo(left.x, left.y);
                ctx.closePath();
                ctx.fillStyle = hexToRgba(accent, 0.72);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent2, 0.78);
                ctx.lineWidth = cell * 0.025;
                ctx.stroke();
            }
            break;
        }
        case 'zigzag': {
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const p = at(frames[i], 0, (i % 2 === 0 ? 1 : -1) * thickness * 0.2);
                if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
            }
            ctx.strokeStyle = hexToRgba(accent, 0.85);
            ctx.lineWidth = thickness * 0.12;
            ctx.stroke();
            if (skin.accent2) {
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const p = at(frames[i], 0, (i % 2 === 0 ? -1 : 1) * thickness * 0.26);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = hexToRgba(accent2, 0.55);
                ctx.lineWidth = thickness * 0.055;
                ctx.stroke();
            }
            break;
        }
        case 'waves': {
            const shift = skin.animated ? t * 2.2 : 0;
            const waves: [string, number, number, number, number][] = [
                [accent, 0.11, 0.8, 0.2, 0],
                [accent2, 0.05, 0.55, 0.13, 1.6]
            ];
            for (const [color, width, alpha, amp, phase] of waves) {
                if (color === accent2 && !skin.accent2) continue;
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const side = Math.sin(i * 1.25 + shift + phase) * thickness * amp;
                    const p = at(frames[i], 0, side);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = hexToRgba(color, alpha);
                ctx.lineWidth = thickness * width;
                ctx.stroke();
            }
            break;
        }
        case 'hearts': {
            for (let i = 0; i < n; i += 2) {
                const f = frames[i];
                const p = at(f, 0, (i % 4 === 0 ? -1 : 1) * cell * 0.1);
                traceHeartPath(p.x, p.y, cell * 0.085);
                ctx.fillStyle = hexToRgba(i % 4 === 0 ? accent2 : accent, 0.85);
                ctx.fill();
            }
            break;
        }
        case 'sparkles': {
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const p = at(f, 0, (i % 2 === 0 ? 1 : -1) * cell * 0.12);
                const pulse = skin.animated ? 0.7 + 0.3 * Math.sin(t * 4 + i * 1.3) : 1;
                const rad = cell * 0.1 * pulse;
                traceStar4Path(p.x, p.y, rad, rad * 0.36);
                ctx.fillStyle = hexToRgba(i % 3 === 0 ? accent2 : accent, 0.92);
                ctx.fill();
            }
            break;
        }
        case 'honey': {
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const rad = cell * 0.135;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = Math.PI / 6 + k * Math.PI / 3;
                    const x = f.x + Math.cos(a) * rad;
                    const y = f.y + Math.sin(a) * rad;
                    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fillStyle = hexToRgba(accent2, 0.2);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent, 0.85);
                ctx.lineWidth = cell * 0.03;
                ctx.stroke();
            }
            break;
        }
        case 'checker': {
            const halfAlong = cell * 0.27;
            const halfSide = thickness * 0.31;
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const corners = [
                    at(f, -halfAlong, -halfSide),
                    at(f, halfAlong, -halfSide),
                    at(f, halfAlong, halfSide),
                    at(f, -halfAlong, halfSide)
                ];
                ctx.beginPath();
                corners.forEach((c, index) => {
                    if (index === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
                });
                ctx.closePath();
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : accent2, 0.34);
                ctx.fill();
            }
            break;
        }
        case 'crystal': {
            const animated = !!skin.animated;
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const shimmer = animated ? 0.5 + 0.5 * Math.sin(t * 3.4 + i * 1.25) : 0.5;
                const grow = animated ? 1 + 0.07 * Math.sin(t * 2.5 + i * 0.9) : 1;
                const p0 = at(f, cell * 0.3 * grow, 0);
                const p1 = at(f, cell * 0.02, -cell * 0.22 * grow);
                const p2 = at(f, -cell * 0.28 * grow, 0);
                const p3 = at(f, cell * 0.02, cell * 0.22 * grow);
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.lineTo(p3.x, p3.y);
                ctx.closePath();
                ctx.fillStyle = hexToRgba(accent, animated ? 0.18 + 0.3 * shimmer : 0.3);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent2, animated ? 0.55 + 0.4 * shimmer : 0.8);
                ctx.lineWidth = cell * (animated ? 0.024 + 0.014 * shimmer : 0.03);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p3.x, p3.y);
                ctx.strokeStyle = `rgba(255, 255, 255, ${animated ? 0.25 + 0.5 * shimmer : 0.4})`;
                ctx.lineWidth = cell * 0.02;
                ctx.stroke();
                if (animated && i % 2 === 0) {
                    const g = at(f, cell * 0.02, 0);
                    const rad = cell * 0.11 * (0.5 + 0.9 * shimmer);
                    traceStar4Path(g.x, g.y, rad, rad * 0.3, t * 0.8 + i);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + 0.65 * shimmer})`;
                    ctx.fill();
                }
            }
            if (animated) {
                // Морозные кристаллики-искры, скользящие вдоль тела.
                for (let i = 0; i < n; i += 3) {
                    const f = frames[i];
                    const prog = ((t * 0.35 + i * 0.21) % 1 + 1) % 1;
                    const side = (i % 2 === 0 ? 1 : -1) * thickness * (0.46 + 0.08 * Math.sin(t * 2 + i));
                    const p = at(f, (prog - 0.5) * cell * 0.8, side);
                    drawSnowflake(p.x, p.y, cell * 0.09 * (0.7 + 0.3 * Math.sin(prog * Math.PI)), i % 2 === 0 ? '#ffffff' : accent2, Math.sin(prog * Math.PI) * 0.9, t + i);
                }
            }
            break;
        }
        case 'flames': {
            const flick = skin.animated ? t * 8.5 : 0;
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                for (const sgn of [-1, 1]) {
                    const wobble = Math.sin(flick + i * 1.7 + sgn) * cell * 0.07;
                    const stretch = 1 + 0.18 * Math.sin(flick * 0.6 + i * 2.3 + sgn);
                    const baseA = at(f, -cell * 0.18, sgn * thickness * 0.2);
                    const baseB = at(f, cell * 0.16, sgn * thickness * 0.2);
                    const side = at(f, 0, sgn * thickness * 0.52 * stretch);
                    const tip = at(f, cell * 0.26, sgn * thickness * 0.4 * stretch);
                    tip.x += f.nx * wobble;
                    tip.y += f.ny * wobble;
                    ctx.beginPath();
                    ctx.moveTo(baseA.x, baseA.y);
                    ctx.quadraticCurveTo(side.x, side.y, tip.x, tip.y);
                    ctx.quadraticCurveTo(side.x, side.y, baseB.x, baseB.y);
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(accent2, 0.76 + 0.14 * Math.sin(flick + i));
                    ctx.fill();
                    const innerTip = at(f, cell * 0.14, sgn * thickness * 0.4 * stretch);
                    ctx.beginPath();
                    ctx.moveTo(baseA.x, baseA.y);
                    ctx.lineTo(innerTip.x, innerTip.y);
                    ctx.lineTo(baseB.x, baseB.y);
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(accent, 0.82 + 0.13 * Math.sin(flick + i + 1.2));
                    ctx.fill();
                }
                if (skin.animated) {
                    // Тлеющий уголь по центру каждого сегмента.
                    const glow = 0.5 + 0.5 * Math.sin(flick * 0.45 + i * 0.9);
                    const core = at(f, cell * 0.04, (i % 2 === 0 ? 1 : -1) * cell * 0.06);
                    ctx.beginPath();
                    ctx.arc(core.x, core.y, cell * 0.1 * (0.6 + 0.5 * glow), 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba('#fff7ed', 0.35 + 0.45 * glow);
                    ctx.fill();
                }
            }
            if (skin.animated) {
                // Взлетающие искры вокруг тела.
                for (let k = 0; k < Math.max(4, Math.floor(n / 2)); k++) {
                    const idx = (k * 3) % n;
                    const prog = ((t * (0.6 + (k % 3) * 0.16) + k * 0.37) % 1 + 1) % 1;
                    const f = frames[idx];
                    const side = (k % 2 === 0 ? 1 : -1) * thickness * (0.55 + prog * 0.35);
                    const p = at(f, Math.sin(t * 3 + k) * cell * 0.3, side);
                    const rad = cell * (0.07 + 0.03 * skinNoise(k + 1)) * (1 - prog * 0.4);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y - prog * cell * 0.7, rad, 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(k % 3 === 0 ? '#fff7ed' : accent, Math.sin(prog * Math.PI) * 0.9);
                    ctx.fill();
                }
            }
            break;
        }
        case 'rainbow': {
            const animated = !!skin.animated;
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const hue = (((i * 30 + (animated ? t * 140 : 0)) % 360) + 360) % 360;
                const wave = animated ? thickness * 0.36 * (0.86 + 0.14 * Math.sin(t * 4 + i * 0.7)) : thickness * 0.33;
                const a = at(f, 0, -wave);
                const b = at(f, 0, wave);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = `hsla(${hue}, 92%, ${animated ? 66 : 64}%, 0.85)`;
                ctx.lineWidth = thickness * 0.2;
                ctx.stroke();
                if (animated) {
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.strokeStyle = `hsla(${(hue + 45) % 360}, 100%, 86%, ${0.35 + 0.3 * Math.sin(t * 5 + i)})`;
                    ctx.lineWidth = thickness * 0.06;
                    ctx.stroke();
                    // Искры-звёздочки по краям.
                    if (i % 2 === 0) {
                        const tw = 0.5 + 0.5 * Math.abs(Math.sin(t * 4 + i * 1.3));
                        const sp = at(f, cell * 0.1, (i % 4 === 0 ? 1 : -1) * thickness * 0.5);
                        traceStar4Path(sp.x, sp.y, cell * 0.1 * (0.5 + 0.7 * tw), cell * 0.03 * (0.5 + 0.7 * tw), t + i);
                        ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + 0.55 * tw})`;
                        ctx.fill();
                    }
                }
            }
            if (animated) {
                // Бегущая радужная волна-лента поверх сегментов.
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const p = at(frames[i], 0, Math.sin(i * 0.8 + t * 3) * thickness * 0.16);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.setLineDash([cell * 0.42, cell * 0.34]);
                ctx.lineDashOffset = -t * cell * 2;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = thickness * 0.07;
                ctx.stroke();
                ctx.setLineDash([]);
            }
            break;
        }
        case 'lava': {
            const animated = !!skin.animated;
            const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
            ctx.save();
            ctx.shadowColor = hexToRgba(accent2, 0.9);
            ctx.shadowBlur = cell * (animated ? 0.34 + 0.14 * pulse : 0.32);
            // Раскалённые трещины, бегущие по телу.
            for (let pass = 0; pass < (animated ? 2 : 1); pass++) {
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const shift = Math.sin(i * 1.7 + t * (animated ? 2.6 : 0)) * (animated ? cell * 0.08 : 0);
                    const p = at(frames[i], shift, (i % 2 === 0 ? 1 : -1) * thickness * (0.13 + pass * 0.12));
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = hexToRgba(pass === 0 ? accent : accent2, (pass === 0 ? 0.85 : 0.6) * pulse);
                ctx.lineWidth = thickness * (pass === 0 ? 0.11 : 0.055);
                ctx.stroke();
            }
            ctx.shadowBlur = 0;
            ctx.beginPath();
            for (let i = 1; i < n - 1; i++) {
                const p = at(frames[i], 0, (i % 2 === 0 ? 1 : -1) * thickness * 0.2);
                if (i === 1) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
            }
            ctx.strokeStyle = hexToRgba('#fff7ed', 0.55 * pulse);
            ctx.lineWidth = thickness * 0.04;
            ctx.stroke();
            ctx.restore();
            if (animated) {
                // Огненные пузыри и искры, всплывающие с тела.
                const bubbles = Math.max(6, Math.floor(n / 1.5));
                for (let k = 0; k < bubbles; k++) {
                    const idx = (k * 5) % n;
                    const prog = ((t * (0.45 + (k % 4) * 0.11) + k * 0.23) % 1 + 1) % 1;
                    const f = frames[idx];
                    const p = at(f, (skinNoise(k * 2.7) - 0.5) * cell * 0.5, (k % 2 === 0 ? 1 : -1) * thickness * (0.35 + 0.15 * prog));
                    const rad = cell * (0.055 + 0.035 * skinNoise(k + 3)) * (1 - prog * 0.3);
                    ctx.beginPath();
                    ctx.arc(p.x + Math.sin(t * 4 + k) * cell * 0.06, p.y - prog * cell * 0.9, rad, 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(k % 3 === 0 ? '#fff7ed' : (k % 3 === 1 ? accent : accent2), Math.sin(prog * Math.PI) * 0.9);
                    ctx.fill();
                }
                for (let i = 0; i < n; i += 2) {
                    const tw = 0.5 + 0.5 * Math.sin(t * 4.6 + i * 1.8);
                    const p = at(frames[i], 0, (i % 4 === 0 ? 1 : -1) * thickness * 0.18);
                    traceStar4Path(p.x, p.y, cell * 0.08 * (0.5 + 0.8 * tw), cell * 0.025 * (0.5 + 0.8 * tw), t * 0.7 + i);
                    ctx.fillStyle = `rgba(255, 247, 237, ${0.3 + 0.65 * tw})`;
                    ctx.fill();
                }
            }
            break;
        }
        case 'void': {
            const animated = !!skin.animated;
            // Тёмная бездна с вращающимися звёздными вихрями.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const side = (skinNoise(i * 2.3 + 0.7) - 0.5) * thickness * 0.6;
                const along = (skinNoise(i * 4.1 + 2) - 0.5) * cell * 0.5;
                const p = at(f, along, side);
                const twinkle = Math.abs(Math.sin(t * 2.4 + i * 1.3));
                const rad = cell * (0.03 + 0.04 * twinkle);
                ctx.beginPath();
                ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(i % 3 === 0 ? accent2 : accent, 0.5 + 0.5 * twinkle);
                ctx.fill();
                if (i % 2 === 0) {
                    const starRad = cell * (0.075 + 0.045 * twinkle);
                    traceStar4Path(p.x, p.y, starRad, starRad * 0.32, animated ? t * 0.8 + i : -Math.PI / 2);
                    ctx.fillStyle = hexToRgba(accent, 0.55 + 0.4 * twinkle);
                    ctx.fill();
                }
                if (animated) {
                    // Кольцо-аккреция вокруг узловых сегментов.
                    if (i % 3 === 0) {
                        const spin = t * 1.6 + i;
                        const q = at(f, 0, 0);
                        ctx.save();
                        ctx.translate(q.x, q.y);
                        ctx.rotate(f.ang);
                        ctx.beginPath();
                        ctx.ellipse(0, 0, cell * 0.34, cell * 0.14, 0, 0, Math.PI * 2);
                        ctx.setLineDash([cell * 0.17, cell * 0.1]);
                        ctx.lineDashOffset = -spin * cell * 0.8;
                        ctx.strokeStyle = hexToRgba(accent2, 0.8);
                        ctx.lineWidth = cell * 0.04;
                        ctx.stroke();
                        ctx.restore();
                        const coreRad = cell * 0.14 * (1 + 0.12 * Math.sin(t * 3.4 + i));
                        const core = ctx.createRadialGradient(q.x, q.y, cell * 0.01, q.x, q.y, coreRad);
                        core.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
                        core.addColorStop(0.6, hexToRgba(skin.palette.outline, 0.85));
                        core.addColorStop(1, hexToRgba(accent2, 0));
                        ctx.fillStyle = core;
                        ctx.beginPath();
                        ctx.arc(q.x, q.y, coreRad, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            if (animated) {
                // Пурпурная дымка по контуру тела.
                ctx.save();
                traceBodyPath(pts);
                ctx.setLineDash([thickness * 0.7, thickness * 0.55]);
                ctx.lineDashOffset = -t * thickness * 1.8;
                ctx.strokeStyle = hexToRgba(accent2, 0.45);
                ctx.lineWidth = thickness * 0.7;
                ctx.stroke();
                ctx.restore();
            }
            break;
        }
        case 'neon': {
            const animated = !!skin.animated;
            const pulse = 0.8 + 0.2 * Math.sin(t * 3);
            ctx.save();
            ctx.shadowColor = hexToRgba(skin.glow || accent2, 0.95);
            ctx.shadowBlur = cell * (animated ? 0.45 + 0.16 * Math.sin(t * 5) : 0.45);
            ctx.beginPath();
            pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
            ctx.strokeStyle = hexToRgba(accent, 0.9 * pulse);
            ctx.lineWidth = thickness * 0.16;
            ctx.stroke();
            ctx.restore();
            for (const sgn of [-1, 1]) {
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const p = at(frames[i], 0, sgn * thickness * 0.27);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = hexToRgba(accent2, 0.85);
                ctx.lineWidth = thickness * 0.055;
                ctx.stroke();
            }
            if (animated) {
                // Бегущие неоновые импульсы и ломаные разряды.
                ctx.save();
                traceBodyPath(pts);
                ctx.setLineDash([thickness * 0.24, thickness * 0.9]);
                ctx.lineDashOffset = -t * thickness * 3.4;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.lineWidth = thickness * 0.06;
                ctx.stroke();
                ctx.restore();
                for (let i = 0; i < n; i++) {
                    const flick = Math.abs(Math.sin(t * 6.5 + i * 1.9));
                    if (flick < 0.55) continue;
                    const f = frames[i];
                    const p = at(f, 0, (i % 2 === 0 ? 1 : -1) * thickness * 0.36);
                    traceStar4Path(p.x, p.y, cell * 0.12 * flick, cell * 0.035 * flick, t * 1.2 + i);
                    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${flick})` : hexToRgba(accent2, flick);
                    ctx.fill();
                }
            }
            break;
        }
        case 'galaxy': {
            // Туманность вдоль тела.
            ctx.save();
            const nebula = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
            nebula.addColorStop(0, hexToRgba(accent2, 0.32));
            nebula.addColorStop(0.5, hexToRgba(skin.glow || accent, 0.2));
            nebula.addColorStop(1, hexToRgba(accent, 0.32));
            ctx.strokeStyle = nebula;
            ctx.lineWidth = thickness * 0.86;
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const wave = Math.sin(i * 0.7 + t * 1.8) * thickness * 0.1;
                const p = at(frames[i], 0, wave);
                if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
            ctx.restore();
            // Звёздное поле.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const count = i % 2 === 0 ? 3 : 2;
                for (let k = 0; k < count; k++) {
                    const seed = i * 7.3 + k * 11.1;
                    const along = (skinNoise(seed + 0.3) - 0.5) * cell * 0.8;
                    const side = (skinNoise(seed + 2.1) - 0.5) * thickness * 0.64;
                    const p = at(f, along, side);
                    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (2.2 + k * 0.7) + seed));
                    const rad = cell * (0.028 + 0.045 * skinNoise(seed + 4.2)) * (0.7 + 0.5 * tw);
                    if ((i + k) % 4 === 0) {
                        traceStar4Path(p.x, p.y, rad * 2.4, rad * 0.7, t * 0.7 + i + k);
                        ctx.fillStyle = hexToRgba((i + k) % 8 === 0 ? accent : '#ffffff', 0.45 + 0.55 * tw);
                        ctx.fill();
                    } else {
                        ctx.beginPath();
                        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                        ctx.fillStyle = hexToRgba(k % 2 === 0 ? accent : accent2, 0.35 + 0.55 * tw);
                        ctx.fill();
                    }
                }
                // Спиральная галактика на каждом третьем сегменте.
                if (i % 3 === 0) {
                    const q = at(f, 0, 0);
                    const spin = t * (i % 2 === 0 ? 1.1 : -0.9) + i;
                    ctx.save();
                    ctx.translate(q.x, q.y);
                    ctx.rotate(spin);
                    for (let arm = 0; arm < 2; arm++) {
                        ctx.beginPath();
                        for (let s = 0; s <= 10; s++) {
                            const kk = s / 10;
                            const ang = arm * Math.PI + kk * 2.4;
                            const rr = cell * (0.03 + kk * 0.24);
                            const px = Math.cos(ang) * rr;
                            const py = Math.sin(ang) * rr * 0.72;
                            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                        }
                        ctx.strokeStyle = hexToRgba(arm === 0 ? accent : accent2, 0.7);
                        ctx.lineWidth = cell * 0.035;
                        ctx.stroke();
                    }
                    ctx.beginPath();
                    ctx.arc(0, 0, cell * 0.05, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                    ctx.fill();
                    ctx.restore();
                }
            }
            // Падающие кометы вдоль тела.
            for (let k = 0; k < 2; k++) {
                const prog = ((t * 0.38 + k * 0.5) % 1 + 1) % 1;
                const idx = Math.min(n - 1, Math.floor(prog * (n - 1)));
                const f = frames[idx];
                const p = at(f, 0, (k === 0 ? 1 : -1) * thickness * 0.2);
                const tail = at(f, -cell * 1.2, (k === 0 ? 1 : -1) * thickness * 0.2);
                const grad = ctx.createLinearGradient(tail.x, tail.y, p.x, p.y);
                grad.addColorStop(0, hexToRgba(accent2, 0));
                grad.addColorStop(1, hexToRgba(accent, 0.95));
                ctx.strokeStyle = grad;
                ctx.lineWidth = thickness * 0.1;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(tail.x, tail.y);
                ctx.lineTo(p.x, p.y);
                ctx.stroke();
                traceStar4Path(p.x, p.y, cell * 0.16, cell * 0.05, t + k);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                ctx.fill();
            }
            break;
        }
        case 'ice': {
            // Ледяной панцирь: грани и трещины.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const shimmer = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.2);
                const w = thickness * (0.34 + 0.05 * Math.sin(t * 2 + i));
                const top = at(f, cell * 0.22, -w);
                const left = at(f, -cell * 0.2, -w * 0.55);
                const bottom = at(f, -cell * 0.26, w * 0.85);
                const right = at(f, cell * 0.12, w * 0.9);
                ctx.beginPath();
                ctx.moveTo(top.x, top.y);
                ctx.lineTo(left.x, left.y);
                ctx.lineTo(bottom.x, bottom.y);
                ctx.lineTo(right.x, right.y);
                ctx.closePath();
                ctx.fillStyle = hexToRgba(i % 2 === 0 ? '#ffffff' : accent2, 0.16 + 0.28 * shimmer);
                ctx.fill();
                ctx.strokeStyle = hexToRgba(accent, 0.65 + 0.3 * shimmer);
                ctx.lineWidth = cell * 0.028;
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(top.x, top.y);
                ctx.lineTo(bottom.x, bottom.y);
                ctx.moveTo(left.x, left.y);
                ctx.lineTo(right.x, right.y);
                ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 + 0.32 * shimmer})`;
                ctx.lineWidth = cell * 0.018;
                ctx.stroke();
                if (i % 2 === 0) {
                    const g = at(f, 0, -thickness * 0.16);
                    const rad = cell * 0.11 * (0.55 + 0.8 * shimmer);
                    traceStar4Path(g.x, g.y, rad, rad * 0.28, t * 0.7 + i);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + 0.55 * shimmer})`;
                    ctx.fill();
                }
            }
            // Парящие снежинки.
            for (let k = 0; k < Math.max(5, Math.floor(n / 2)); k++) {
                const idx = (k * 3 + 1) % n;
                const prog = ((t * (0.22 + (k % 3) * 0.05) + k * 0.27) % 1 + 1) % 1;
                const f = frames[idx];
                const side = (k % 2 === 0 ? 1 : -1) * thickness * (0.5 + 0.16 * Math.sin(t * 2 + k));
                const p = at(f, (prog - 0.5) * cell, side);
                const flake = cell * (0.11 + 0.03 * Math.sin(t * 3 + k));
                drawSnowflake(p.x, p.y, flake, k % 2 === 0 ? '#ffffff' : accent, 0.7 + 0.3 * Math.sin(t * 4 + k), t * 0.9 + k);
            }
            break;
        }
        case 'storm': {
            // Тёмные грозовые полосы.
            ctx.save();
            traceBodyPath(pts);
            ctx.strokeStyle = hexToRgba(skin.palette.bottom, 0.45);
            ctx.lineWidth = thickness * 0.2;
            ctx.setLineDash([thickness * 0.9, thickness * 0.45]);
            ctx.lineDashOffset = -t * thickness * 1.4;
            ctx.stroke();
            ctx.restore();
            // Ломаная молния вдоль тела.
            const flick = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(t * 6.8)), 0.7);
            ctx.save();
            ctx.shadowColor = hexToRgba(skin.glow || accent2, 0.95);
            ctx.shadowBlur = cell * 0.42 * flick;
            const boltPts = frames.map((f, i) => at(f, 0, (i % 2 === 0 ? 1 : -1) * thickness * (0.14 + 0.1 * Math.sin(t * 12 + i))));
            ctx.beginPath();
            boltPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
            ctx.strokeStyle = hexToRgba(accent, 0.9 * flick);
            ctx.lineWidth = thickness * 0.11;
            ctx.stroke();
            ctx.restore();
            ctx.beginPath();
            boltPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 + 0.28 * flick})`;
            ctx.lineWidth = thickness * 0.035;
            ctx.stroke();
            // Ответвления-разряды.
            for (let i = 1; i < n; i += 2) {
                const f = frames[i];
                const bp = Math.abs(Math.sin(t * 5.4 + i * 1.6));
                if (bp < 0.35) continue;
                const dirSign = i % 4 === 1 ? 1 : -1;
                const start = boltPts[i];
                const fork = at(f, cell * 0.22, dirSign * thickness * 0.62);
                const tip = at(f, cell * 0.46, dirSign * thickness * 0.98);
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                ctx.lineTo(fork.x, fork.y);
                ctx.lineTo(tip.x, tip.y);
                ctx.strokeStyle = hexToRgba(accent2, 0.8 * bp * flick);
                ctx.lineWidth = cell * 0.06;
                ctx.stroke();
                traceStar4Path(tip.x, tip.y, cell * 0.11 * bp, cell * 0.03 * bp, t + i);
                ctx.fillStyle = `rgba(255, 255, 255, ${bp})`;
                ctx.fill();
            }
            break;
        }
        case 'midas': {
            // Золотые чешуйки-монеты и бегущий блеск.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                for (const sgn of [-1, 1]) {
                    const shimmer = 0.5 + 0.5 * Math.sin(t * 4 + i * 0.85 + sgn * 1.1);
                    const p = at(f, (i % 2 === 0 ? -0.08 : 0.08) * cell, sgn * thickness * 0.2);
                    const rad = cell * 0.15;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
                    const grad = ctx.createRadialGradient(p.x - rad * 0.3, p.y - rad * 0.3, rad * 0.1, p.x, p.y, rad);
                    grad.addColorStop(0, `rgba(255, 253, 231, ${0.6 + 0.35 * shimmer})`);
                    grad.addColorStop(0.55, hexToRgba(accent2, 0.62 + 0.3 * shimmer));
                    grad.addColorStop(1, hexToRgba('#b45309', 0.72));
                    ctx.fillStyle = grad;
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(accent, 0.72 + 0.26 * shimmer);
                    ctx.lineWidth = cell * 0.03;
                    ctx.stroke();
                    if ((i + (sgn > 0 ? 1 : 0)) % 3 === 0) {
                        const gx = p.x - rad * 0.25;
                        const gy = p.y - rad * 0.25;
                        traceStar4Path(gx, gy, cell * 0.11 * (0.5 + 0.8 * shimmer), cell * 0.032 * (0.5 + 0.8 * shimmer), t * 0.9 + i);
                        ctx.fillStyle = `rgba(255, 253, 231, ${0.35 + 0.65 * shimmer})`;
                        ctx.fill();
                    }
                }
            }
            // Волна чистого золота.
            ctx.save();
            ctx.beginPath();
            pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
            ctx.setLineDash([thickness * 0.5, thickness * 2.2]);
            ctx.lineDashOffset = -t * thickness * 2.6;
            ctx.strokeStyle = 'rgba(255, 253, 231, 0.75)';
            ctx.lineWidth = thickness * 0.1;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
            // Фонтаны золотых крупинок.
            for (let k = 0; k < Math.max(6, n); k++) {
                const idx = (k * 5 + 1) % n;
                const prog = ((t * (0.42 + (k % 3) * 0.12) + k * 0.29) % 1 + 1) % 1;
                const f = frames[idx];
                const side = (k % 2 === 0 ? 1 : -1) * thickness * (0.5 + 0.32 * prog);
                const p = at(f, Math.sin(t * 3 + k) * cell * 0.2, side);
                const sz = cell * 0.075 * (1 - prog * 0.35);
                traceStar4Path(p.x, p.y - prog * cell * 0.6, sz * (0.8 + 0.4 * Math.sin(t * 5 + k)), sz * 0.34, t * 1.4 + k);
                ctx.fillStyle = hexToRgba(k % 3 === 0 ? '#fffde7' : accent2, Math.sin(prog * Math.PI) * 0.95);
                ctx.fill();
            }
            break;
        }
        case 'aurora': {
            // Переливающиеся ленты северного сияния вдоль тела.
            const palette = [accent, accent2, skin.palette.highlight, skin.glow || accent];
            for (let layer = 0; layer < 3; layer++) {
                const offset = (layer - 1) * thickness * 0.22;
                ctx.beginPath();
                for (let i = 0; i < n; i++) {
                    const f = frames[i];
                    const sw = Math.sin(i * 0.6 + t * 2.4 + layer * 1.7) * thickness * 0.16;
                    const p = at(f, 0, offset + sw);
                    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
                }
                const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
                grad.addColorStop(0, hexToRgba(palette[layer], 0.55));
                grad.addColorStop(0.5, hexToRgba(palette[layer + 1], 0.5));
                grad.addColorStop(1, hexToRgba(palette[layer], 0.55));
                ctx.save();
                ctx.shadowColor = hexToRgba(skin.glow || accent, 0.85);
                ctx.shadowBlur = cell * 0.3;
                ctx.strokeStyle = grad;
                ctx.lineWidth = thickness * 0.17;
                ctx.lineCap = 'round';
                ctx.stroke();
                ctx.restore();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                ctx.lineWidth = thickness * 0.035;
                ctx.stroke();
            }
            // Мерцающие звёздочки на гребне.
            for (let i = 0; i < n; i++) {
                if (i % 2 !== 0) continue;
                const f = frames[i];
                const tw = 0.5 + 0.5 * Math.sin(t * 3.6 + i * 1.4);
                const side = (i % 4 === 0 ? 1 : -1) * thickness * (0.38 + 0.08 * Math.sin(t * 2 + i));
                const p = at(f, cell * 0.1, side);
                const rad = cell * (0.06 + 0.055 * tw);
                traceStar4Path(p.x, p.y, rad, rad * 0.3, t * 0.9 + i);
                ctx.fillStyle = hexToRgba(i % 4 === 0 ? '#ffffff' : accent2, 0.4 + 0.6 * tw);
                ctx.fill();
            }
            break;
        }
        case 'dark': {
            // Тёмные щупальца и багровые прожилки.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + i * 0.95);
                for (const sgn of [-1, 1]) {
                    const wob = Math.sin(t * 3.4 + i * 1.25 + sgn * 1.6) * cell * 0.08;
                    const root = at(f, 0, sgn * thickness * 0.2);
                    const tip = at(f, wob, sgn * thickness * (0.5 + 0.14 * pulse));
                    ctx.beginPath();
                    ctx.moveTo(root.x, root.y);
                    ctx.quadraticCurveTo(root.x + f.nx * sgn * thickness * 0.42, root.y + f.ny * sgn * thickness * 0.42, tip.x, tip.y);
                    ctx.strokeStyle = hexToRgba(sgn > 0 ? accent2 : accent, 0.55 + 0.35 * pulse);
                    ctx.lineWidth = thickness * 0.085;
                    ctx.lineCap = 'round';
                    ctx.stroke();
                }
                if (i % 2 === 0) {
                    const q = at(f, 0, 0);
                    const eyePulse = 0.6 + 0.4 * Math.abs(Math.sin(t * 2.6 + i));
                    ctx.save();
                    ctx.translate(q.x, q.y);
                    ctx.rotate(f.ang);
                    ctx.beginPath();
                    ctx.ellipse(0, 0, cell * 0.2, cell * 0.11, 0, 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(skin.palette.outline, 0.85);
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(accent, 0.85);
                    ctx.lineWidth = cell * 0.028;
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.ellipse(0, 0, cell * 0.065, cell * 0.1 * eyePulse, 0, 0, Math.PI * 2);
                    ctx.fillStyle = hexToRgba(accent, 0.75 + 0.25 * eyePulse);
                    ctx.fill();
                    ctx.restore();
                }
            }
            // Тёмная дымка с пурпурным свечением.
            ctx.save();
            traceBodyPath(pts);
            ctx.setLineDash([thickness * 0.55, thickness * 0.7]);
            ctx.lineDashOffset = t * thickness * 1.5;
            ctx.strokeStyle = hexToRgba(accent2, 0.42);
            ctx.lineWidth = thickness * 0.82;
            ctx.stroke();
            ctx.restore();
            for (let k = 0; k < Math.max(4, Math.floor(n / 2)); k++) {
                const idx = (k * 4) % n;
                const prog = ((t * (0.3 + (k % 3) * 0.08) + k * 0.31) % 1 + 1) % 1;
                const f = frames[idx];
                const p = at(f, (prog - 0.5) * cell, (k % 2 === 0 ? 1 : -1) * thickness * (0.42 + 0.2 * prog));
                ctx.beginPath();
                ctx.arc(p.x, p.y, cell * 0.07 * (1 - prog * 0.4), 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(k % 2 === 0 ? accent : accent2, Math.sin(prog * Math.PI) * 0.7);
                ctx.fill();
            }
            break;
        }
        case 'dragon': {
            // Чешуя дракона, пламенный гребень и сияющие глаза.
            for (let i = 0; i < n; i++) {
                const f = frames[i];
                const glow = 0.5 + 0.5 * Math.sin(t * 3.4 + i * 1.05);
                for (const sgn of [-1, 1]) {
                    const p = at(f, (i % 2 === 0 ? -0.06 : 0.06) * cell, sgn * thickness * 0.2);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, cell * 0.16, f.ang + 0.15, f.ang + Math.PI - 0.15);
                    ctx.fillStyle = hexToRgba(sgn > 0 ? accent2 : accent, 0.16 + 0.24 * glow);
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(sgn > 0 ? accent2 : accent, 0.55 + 0.4 * glow);
                    ctx.lineWidth = cell * 0.035;
                    ctx.stroke();
                }
                // Огненный гребень по хребту.
                if (i % 2 === 0) {
                    const sway = Math.sin(t * 5 + i * 1.3) * cell * 0.08;
                    const baseA = at(f, -cell * 0.2, 0);
                    const baseB = at(f, cell * 0.2, 0);
                    const tip = at(f, sway, -thickness * (0.74 + 0.12 * glow));
                    ctx.beginPath();
                    ctx.moveTo(baseA.x, baseA.y);
                    ctx.quadraticCurveTo(at(f, 0, -thickness * 0.44).x, at(f, 0, -thickness * 0.44).y, tip.x, tip.y);
                    ctx.quadraticCurveTo(at(f, cell * 0.14, -thickness * 0.4).x, at(f, cell * 0.14, -thickness * 0.4).y, baseB.x, baseB.y);
                    ctx.closePath();
                    ctx.fillStyle = hexToRgba(i % 4 === 0 ? '#fff7ed' : accent2, 0.7 + 0.2 * glow);
                    ctx.fill();
                    ctx.strokeStyle = hexToRgba(accent, 0.85);
                    ctx.lineWidth = cell * 0.03;
                    ctx.stroke();
                }
                // Светящиеся чешуйки-искры.
                if (i % 3 === 0) {
                    const q = at(f, cell * 0.08, (i % 2 === 0 ? 1 : -1) * cell * 0.1);
                    const tw = 0.5 + 0.5 * Math.sin(t * 4.4 + i * 1.7);
                    traceStar4Path(q.x, q.y, cell * 0.12 * (0.5 + 0.7 * tw), cell * 0.036 * (0.5 + 0.7 * tw), t + i);
                    ctx.fillStyle = `rgba(255, 251, 235, ${0.35 + 0.6 * tw})`;
                    ctx.fill();
                }
            }
            // Огненное дыхание: угольки, летящие за головой.
            for (let k = 0; k < 8; k++) {
                const idx = Math.min(n - 1, (k * 2) % n);
                const prog = ((t * (0.55 + (k % 3) * 0.13) + k * 0.41) % 1 + 1) % 1;
                const f = frames[idx];
                const p = at(f, Math.sin(t * 4 + k) * cell * 0.3, (k % 2 === 0 ? 1 : -1) * thickness * (0.4 + 0.42 * prog));
                const rad = cell * (0.08 + 0.03 * skinNoise(k + 2)) * (1 - prog * 0.4);
                ctx.beginPath();
                ctx.arc(p.x + Math.sin(t * 5 + k * 2) * cell * 0.1, p.y - prog * cell * 0.5, rad, 0, Math.PI * 2);
                ctx.fillStyle = hexToRgba(k % 2 === 0 ? accent2 : accent, Math.sin(prog * Math.PI) * 0.92);
                ctx.fill();
            }
            break;
        }
        default:
            break;
    }
    ctx.restore();
}

// Общие престиж-эффекты редких и легендарных змей: аура, кольца, блик и парящие искры.
function drawSnakePrestigeFx(skin: SnakeSkinDef, pts: { x: number; y: number }[], thickness: number, dir: Direction, t: number): void {
    if (!pts.length || !isRareOrLegendary(skin)) return;
    const legendary = isLegendary(skin);
    const accent = skin.accent;
    const accent2 = skin.accent2 || accent;
    const glow = skin.glow || accent2;
    const cell = renderCell;
    const frames = buildSnakeFrames(pts, dir);
    const n = frames.length;

    // Пульсирующая внутренняя подсветка вдоль тела.
    const auraPulse = 0.72 + 0.28 * Math.sin(t * (legendary ? 2.6 : 2.2));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = hexToRgba(glow, (legendary ? 0.85 : 0.65) * auraPulse);
    ctx.shadowBlur = cell * (legendary ? 0.7 : 0.5) * auraPulse;
    traceBodyPath(pts);
    ctx.strokeStyle = hexToRgba(glow, (legendary ? 0.22 : 0.14) * auraPulse);
    ctx.lineWidth = thickness * 0.34;
    ctx.stroke();
    ctx.restore();

    // Бегущий блик по телу.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traceBodyPath(pts);
    ctx.setLineDash([thickness * (legendary ? 0.9 : 0.65), thickness * 2.6]);
    ctx.lineDashOffset = -t * thickness * (legendary ? 2.6 : 2.0);
    ctx.strokeStyle = hexToRgba('#ffffff', legendary ? 0.62 : 0.46);
    ctx.lineWidth = thickness * (legendary ? 0.18 : 0.14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Редкие: одно пульсирующее кольцо на голове; легендарные: два вращающихся кольца.
    const head = frames[0];
    ctx.save();
    for (let ring = 0; ring < (legendary ? 2 : 1); ring++) {
        const radius = thickness * (legendary ? (ring === 0 ? 0.86 : 0.98) : 0.86) * (0.94 + 0.06 * Math.sin(t * 3 + ring));
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(t * (ring === 0 ? 1.1 : -0.85));
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.setLineDash([thickness * (ring === 0 ? 0.32 : 0.2), thickness * (ring === 0 ? 0.22 : 0.16)]);
        ctx.lineDashOffset = (ring === 0 ? 1 : -1) * t * thickness * 1.2;
        ctx.strokeStyle = hexToRgba(ring === 0 ? accent : glow, legendary ? 0.7 : 0.5);
        ctx.lineWidth = Math.max(1, thickness * (ring === 0 ? 0.085 : 0.055));
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();

    // Парящие искры вокруг сегментов.
    const sparkleCount = Math.min(18, Math.max(legendary ? 6 : 4, Math.round(n * (legendary ? 0.9 : 0.65))));
    for (let k = 0; k < sparkleCount; k++) {
        const idx = (k * 3 + 1) % n;
        const f = frames[idx];
        const seed = k * 7.7 + 1.3;
        const sideSign = k % 2 === 0 ? 1 : -1;
        const drift = ((t * (0.3 + (k % 3) * 0.09) + k * 0.27) % 1 + 1) % 1;
        const side = sideSign * thickness * (0.5 + 0.38 * drift + 0.08 * skinNoise(seed));
        const along = (skinNoise(seed + 2.4) - 0.5) * cell * 0.9 + Math.sin(t * 2 + k) * cell * 0.12;
        const x = f.x + f.tx * along + f.nx * side;
        const y = f.y + f.ty * along + f.ny * side - drift * cell * 0.35;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * (2.6 + (k % 3) * 0.6) + seed));
        const rad = cell * (legendary ? 0.13 : 0.1) * (0.55 + 0.55 * skinNoise(seed + 5.1)) * (0.65 + 0.55 * twinkle);
        const fade = Math.sin(drift * Math.PI);
        if (k % 3 === 0) {
            traceStar4Path(x, y, rad, rad * 0.32, t * 0.8 + k);
        } else {
            ctx.beginPath();
            ctx.arc(x, y, rad * 0.55, 0, Math.PI * 2);
        }
        ctx.fillStyle = hexToRgba(k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? accent : accent2), fade * (0.55 + 0.45 * twinkle));
        ctx.fill();
    }
    // Легендарные: дополнительные крупные звёзды над телом.
    if (legendary) {
        for (let k = 0; k < 3; k++) {
            const f = frames[Math.min(n - 1, Math.floor((k + 0.5) * n / 3))];
            const bob = Math.sin(t * 2.2 + k * 1.9) * cell * 0.14;
            const tw = 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + k * 1.7));
            const rad = cell * (0.2 + 0.09 * tw);
            traceStar4Path(f.x, f.y - thickness * 0.62 + bob, rad, rad * 0.3, t * 0.9 + k);
            ctx.fillStyle = hexToRgba(k === 1 ? '#ffffff' : accent, 0.55 + 0.45 * tw);
            ctx.fill();
        }
    }
}

function drawSnakeBody(
    segments: Cell[],
    dir: Direction,
    skinOrPalette: SnakeSkinDef | SnakePalette,
    mouth: { dir: Direction; openness: number } | null = null,
    lookDir: Direction = dir,
    now: number = performance.now()
): void {
    if (!segments.length) return;
    const skin: SnakeSkinDef = (skinOrPalette as SnakeSkinDef).palette
        ? skinOrPalette as SnakeSkinDef
        : {
            id: 'custom',
            name: '',
            rarity: 'common',
            pattern: 'classic',
            accent: (skinOrPalette as SnakePalette).highlight,
            palette: skinOrPalette as SnakePalette
        };
    const palette = skin.palette;
    const pts = segments.map(s => ({
        x: s.x * renderCell + renderCell / 2,
        y: s.y * renderCell + renderCell / 2
    }));

    const thickness = renderCell * 0.72;
    const t = now / 1000;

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

    // Цветное свечение вокруг тела (у редких и легендарных — сильнее и с пульсацией)
    if (skin.glow) {
        const prestige = isRareOrLegendary(skin);
        const legendary = isLegendary(skin);
        const pulse = skin.animated ? 0.7 + 0.3 * Math.sin(t * (legendary ? 2.6 : 3)) : 0.85;
        ctx.save();
        if (legendary) {
            // Внешний широкий ореол легендарных
            ctx.shadowColor = hexToRgba(skin.glow, 0.55 * pulse);
            ctx.shadowBlur = renderCell * 1.05;
            ctx.strokeStyle = hexToRgba(skin.glow, 0.35);
            ctx.lineWidth = thickness + renderCell * 0.14;
            traceBodyPath(pts);
            ctx.stroke();
        }
        ctx.shadowColor = hexToRgba(skin.glow, 0.9 * pulse);
        ctx.shadowBlur = renderCell * (prestige ? (legendary ? 0.82 : 0.7) : 0.55) * (skin.animated ? pulse : 1);
        ctx.strokeStyle = palette.outline;
        ctx.lineWidth = thickness + renderCell * 0.05;
        traceBodyPath(pts);
        ctx.stroke();
        ctx.restore();
    }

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

    // Тёмная подложка для «тёмных» узоров
    if (skin.pattern === 'void' || skin.pattern === 'lava' || skin.pattern === 'dark' || skin.pattern === 'galaxy') {
        ctx.strokeStyle = 'rgba(4, 2, 12, 0.34)';
        ctx.lineWidth = thickness * 0.74;
        traceBodyPath(pts);
        ctx.stroke();
    }

    // Узор скина
    drawSnakePattern(skin, pts, thickness, dir, t);

    // Общие престиж-эффекты редких и легендарных
    drawSnakePrestigeFx(skin, pts, thickness, dir, t);

    // Мягкий блик сверху (у обычных скинов он деликатнее)
    ctx.globalAlpha = skin.rarity === 'common' ? 0.16 : 0.3;
    ctx.strokeStyle = palette.highlight;
    ctx.lineWidth = thickness * (skin.rarity === 'common' ? 0.2 : 0.26);
    ctx.translate(-thickness * 0.08, -thickness * 0.12);
    traceBodyPath(pts);
    ctx.stroke();

    ctx.restore();

    if (mouth && mouth.openness > 0.01) {
        drawSnakeMouth(pts[0], mouth.dir, mouth.openness, palette.outline);
    }

    drawSnakeEyes(pts[0], lookDir, palette.outline, skin.eye);
}

function drawSnakePreview(target: HTMLCanvasElement, skin: SnakeSkinDef, now: number = performance.now()): void {
    const pctx = target.getContext('2d');
    if (!pctx) return;
    const prevCtx = ctx;
    const prevCell = renderCell;
    ctx = pctx;
    renderCell = target.width / 5.6;
    pctx.clearRect(0, 0, target.width, target.height);
    const bg = pctx.createRadialGradient(target.width / 2, target.height / 2, 2, target.width / 2, target.height / 2, target.width / 2);
    bg.addColorStop(0, 'rgba(255,255,255,0.14)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    pctx.fillStyle = bg;
    pctx.fillRect(0, 0, target.width, target.height);
    const segments: Cell[] = [
        { x: 4.25, y: 2.65 },
        { x: 3.65, y: 2.95 },
        { x: 2.95, y: 2.9 },
        { x: 2.3, y: 2.5 },
        { x: 1.7, y: 1.9 },
        { x: 1.25, y: 1.65 }
    ];
    drawSnakeBody(segments, 'RIGHT', skin, null, 'RIGHT', now);
    ctx = prevCtx;
    renderCell = prevCell;
}

function drawSnake(alpha: number): void {
    const segments = getInterpolatedSnake(alpha);
    const now = performance.now();
    const mouthProgress = (now - mouthStartTime) / MOUTH_DURATION;
    const mouth = mouthProgress >= 0 && mouthProgress <= 1
        ? { dir: direction, openness: Math.sin(Math.PI * mouthProgress) }
        : null;
    drawSnakeBody(segments, direction, getSnakeSkin(selectedSnakeSkin), mouth, pending1 || direction, now);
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
function drawSnakeEyes(head: Cell, lookDirection: Direction = pending1 || direction, outline = '#1e3a8a', eyeColor = '#ffffff'): void {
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
        ctx.fillStyle = eyeColor || '#ffffff';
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
    const invitedRoom = readRoomInviteFromUrl();
    if (invitedRoom) {
        if (mpRoomCode) mpRoomCode.value = invitedRoom;
        if (currentAccount) {
            openMultiplayer();
            if (mpRoomCode) mpRoomCode.value = invitedRoom;
            setTimeout(() => joinMpRoom(), 0);
        } else {
            pendingInviteRoom = invitedRoom;
        }
    }
    if (!currentAccount) {
        openAuthModal('register');
        setAuthMessage('Сначала зарегистрируйтесь или войдите — без аккаунта играть нельзя.', '');
    }
    requestAnimationFrame(animationFrame);
}

initApp();
