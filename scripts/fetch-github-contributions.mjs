import fs from 'node:fs';
import path from 'node:path';

const USERNAME = 'Mskritika20';
const OUT_FILE = path.resolve(process.cwd(), 'src', 'data', 'githubActivity.json');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function main() {
  const res = await fetch(`https://github.com/users/${USERNAME}/contributions`, {
    headers: { 'User-Agent': 'portfolio-static-sync' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch contributions: HTTP ${res.status}`);
  }

  const html = await res.text();
  const totalMatch = html.match(/(\d[\d,]*)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const totalContributions = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;

  // Parse tooltip text keyed by day cell id (e.g. "contribution-day-component-0-49" => "3 contributions on December 6th.")
  const tooltipMap = new Map();
  const tooltipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  let tipMatch;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const id = tipMatch[1].trim();
    const label = tipMatch[2].replace(/\s+/g, ' ').trim();
    if (id && label) {
      tooltipMap.set(id, label);
    }
  }

  // Parse each day <td> in an attribute-order-independent way
  const tdRegex = /<td\b[^>]*\bclass="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
  const days = [];
  let tdMatch;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const tag = tdMatch[0];
    const dateMatch = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/);
    const levelMatch = tag.match(/\bdata-level="(\d)"/);
    const idMatch = tag.match(/\bid="([^"]+)"/);
    if (!dateMatch || !levelMatch) continue;

    const date = dateMatch[1];
    const level = Number(levelMatch[1]);
    const rawLabel = idMatch ? tooltipMap.get(idMatch[1]) : undefined;
    const label = rawLabel ?? `No contributions on ${date}.`;
    const countMatch = /^(\d[\d,]*)\s+contributions?/i.exec(label);
    const count = countMatch ? Number(countMatch[1].replace(/,/g, '')) : 0;

    days.push({ date, level, count, label });
  }

  // Sort chronologically in case DOM table order is row-major (Sun..Sat across weeks)
  days.sort((a, b) => a.date.localeCompare(b.date));

  if (days.length === 0) {
    throw new Error('No contribution day cells parsed from GitHub response.');
  }

  // Group into Sunday-anchored week columns
  const weeks = [];
  let currentWeek = [];
  for (const day of days) {
    const dt = new Date(`${day.date}T00:00:00Z`);
    const dow = dt.getUTCDay(); // 0 = Sun
    if (dow === 0 && currentWeek.length > 0) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    if (currentWeek.length === 0 && dow > 0) {
      for (let pad = 0; pad < dow; pad++) {
        currentWeek.push(null);
      }
    }
    currentWeek.push(day);
  }
  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  // Build month labels placed at the first week containing the 1st..7th of each month
  const monthLabels = [];
  let lastMonth = -1;
  weeks.forEach((week, weekIdx) => {
    const firstReal = week.find(Boolean);
    if (!firstReal) return;
    const m = Number(firstReal.date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      monthLabels.push({ weekIndex: weekIdx, label: MONTHS[m] });
      lastMonth = m;
    }
  });

  const payload = {
    username: USERNAME,
    profileUrl: `https://github.com/${USERNAME}`,
    fetchedAt: new Date().toISOString().slice(0, 10),
    totalContributions,
    rangeStart: days[0].date,
    rangeEnd: days[days.length - 1].date,
    weekCount: weeks.length,
    monthLabels,
    weeks,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(
    `Saved ${days.length} real days (${totalContributions} contributions, ${weeks.length} weeks) -> ${OUT_FILE}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
