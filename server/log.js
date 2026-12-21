// 로그: 한 줄에 JSON 하나(운영) 또는 읽기 쉬운 글(개발). 비밀번호·토큰은 절대 넘기지 않는다.
const JSON_LOG = process.env.LOG_FORMAT ? process.env.LOG_FORMAT === 'json' : process.env.NODE_ENV === 'production';

function write(level, msg, data) {
  const stream = level === 'error' ? process.stderr : process.stdout;
  let extra = data;
  if (data instanceof Error) extra = { error: data.message, stack: data.stack };
  else if (data?.err instanceof Error) extra = { ...data, err: data.err.message, stack: data.err.stack };
  if (JSON_LOG) stream.write(JSON.stringify({ time: new Date().toISOString(), level, msg, ...extra }) + '\n');
  else {
    const { stack, ...rest } = extra || {};
    const tail = Object.keys(rest).length ? ' ' + JSON.stringify(rest) : '';
    stream.write(`[${level}] ${msg}${tail}${stack ? '\n' + stack : ''}\n`);
  }
}
export const log = {
  info: (msg, data) => write('info', msg, data),
  warn: (msg, data) => write('warn', msg, data),
  error: (msg, data) => write('error', msg, data),
};
