function beijingDate() {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function historyHighlights(extract) {
  const section = extract.split(/^==\s*(?:大事记|大事紀|大事纪|大事記|事件)\s*==\s*$/m)[1]
    ?.split(/^==(?!=)/m)[0] || '';
  const entries = Array.from(section.matchAll(/^(\d{1,4})年[：:]\s*([^\n]{4,180})$/gm), ([, year, text]) => ({
    year,
    text: text.trim()
  }));
  const eras = [
    entry => Number(entry.year) < 1900,
    entry => Number(entry.year) >= 1900 && Number(entry.year) < 1950,
    entry => Number(entry.year) >= 1950
  ];
  const highlights = new Set(eras.map(era => entries.find(era)).filter(Boolean));
  for (const entry of entries) {
    if (highlights.size >= 3) break;
    highlights.add(entry);
  }
  return [...highlights].sort((a, b) => Number(a.year) - Number(b.year));
}

async function historyToday() {
  const [, month, day] = beijingDate().split('-').map(Number);
  const date = month + '月' + day + '日';
  const source = 'https://zh.wikipedia.org/zh-cn/' + encodeURIComponent(date);
  const url = new URL('https://zh.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    origin: '*',
    prop: 'extracts',
    explaintext: '1',
    exsectionformat: 'wiki',
    titles: date,
    variant: 'zh-cn',
    format: 'json',
    formatversion: '2'
  }).toString();
  let events = [];
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3500)
    });
    if (response.ok) {
      const data = await response.json();
      events = historyHighlights(data.query?.pages?.[0]?.extract || '');
    }
  } catch {
    // Preserve a dated source link when Wikipedia cannot be reached.
  }
  return { date, events, source };
}

export {historyToday,historyHighlights};
