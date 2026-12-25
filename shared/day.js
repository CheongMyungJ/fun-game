// 한국 시각 기준 날짜 'YYYY-MM-DD' (자정에 바뀐다). 아무것도 불러오지 않아 어디서든 쓸 수 있다
export function dayKey(now) { return new Date(now + 9 * 3600000).toISOString().slice(0, 10); }
export function msToNextDay(now) { return 86400000 - ((now + 9 * 3600000) % 86400000); }
