export function formatDurationMs(diffMs) {
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, formatted: '0d 00h 00m 00s' };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = n => String(n).padStart(2, '0');
  return {
    days,
    hours,
    minutes,
    seconds,
    formatted: `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
  };
}
