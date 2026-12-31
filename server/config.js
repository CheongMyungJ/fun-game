// 환경 변수 → 설정. 잘못된 값은 서버를 켤 때 바로 알린다. (설명은 README 의 "환경 변수")
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function int(env, name, def, min, max) {
  const raw = env[name];
  if (raw === undefined || raw === '') return def;
  const v = Number(raw);
  if (!Number.isInteger(v) || v < min || v > max) throw new Error(`환경 변수 ${name} 값이 올바르지 않습니다: "${raw}" (${min}~${max} 사이의 정수)`);
  return v;
}
const flag = (env, name) => env[name] === '1' || env[name] === 'true';
const list = (env, name) => String(env[name] || '').split(',').map((s) => s.trim()).filter(Boolean);

export function loadConfig(env = process.env) {
  const databaseUrl = env.DATABASE_URL || '';
  if (databaseUrl && !/^postgres(ql)?:\/\//.test(databaseUrl)) throw new Error('DATABASE_URL 은 postgres:// 로 시작해야 합니다.');
  if (env.MOVE_FROM_DATABASE_URL && !(databaseUrl && /^postgres(ql)?:\/\//.test(env.MOVE_FROM_DATABASE_URL))) throw new Error('MOVE_FROM_DATABASE_URL 은 postgres:// 로 시작해야 하고, DATABASE_URL 도 함께 있어야 합니다.');
  return {
    port: int(env, 'PORT', 8080, 1, 65535),
    host: env.HOST || '0.0.0.0',
    dataDir: env.DATA_DIR || path.resolve(here, '../data'),
    distDir: path.resolve(here, '../dist'),
    databaseUrl,
    moveFrom: env.MOVE_FROM_DATABASE_URL || '',      // 옛 Postgres 의 주소. 있으면 켤 때 한 번 databaseUrl 로 자료를 옮긴다
    dbPoolMax: int(env, 'DB_POOL_MAX', 5, 1, 50),
    cheats: flag(env, 'DEV_CHEATS'),
    quietWorld: flag(env, 'QUIET_WORLD'),      // 정예와 돌발 사건이 저절로 나오지 않게 한다(자동 시험용)
    // 이 아이디로 로그인하면 관리자 명령을 쓸 수 있다
    adminUsers: new Set(list(env, 'ADMIN_USERS').map((s) => s.toLowerCase())),
    // 신뢰하는 프록시 수. X-Forwarded-For 의 오른쪽에서 몇 번째를 접속 IP 로 볼지 정한다 (0 = 프록시 없음)
    trustProxy: int(env, 'TRUST_PROXY', 0, 0, 10),
    // 프록시가 접속 IP 를 따로 넣어 주는 헤더(예: cf-connecting-ip). 있으면 이것을 먼저 쓴다
    clientIpHeader: (env.CLIENT_IP_HEADER || '').toLowerCase(),
    allowedOrigins: new Set(list(env, 'ALLOWED_ORIGINS')),
    maxPlayers: int(env, 'MAX_PLAYERS', 300, 1, 5000),
    maxConnPerIp: int(env, 'MAX_CONN_PER_IP', 40, 1, 100000),
    registerLimit: int(env, 'REGISTER_LIMIT', 20, 1, 1000000),
    authLimit: int(env, 'AUTH_LIMIT', 30, 1, 1000000),
    // SQLite 를 쓸 때: 몇 시간마다 백업할지(0 = 안 함)와 남겨 둘 개수
    backupHours: int(env, 'BACKUP_HOURS', 24, 0, 720),
    backupKeep: int(env, 'BACKUP_KEEP', 7, 1, 365),
    metricsToken: env.METRICS_TOKEN || '',
    // 약관과 개인정보 처리방침에 들어갈 운영자 이름과 연락처
    operatorName: env.OPERATOR_NAME || '',
    operatorContact: env.OPERATOR_CONTACT || '',
    hostingInfo: env.HOSTING_INFO || '',
    production: env.NODE_ENV === 'production',
  };
}
