// Build ke waqt Google Calendar (India holidays, Hindi) se tyohar lata hai
const URL_ICS = 'https://calendar.google.com/calendar/ical/hi.indian%23holiday%40group.v.calendar.google.com/public/basic.ics';

export async function GET() {
  let list = [];
  try {
    const res = await fetch(URL_ICS);
    if (!res.ok) throw new Error(res.status);
    const text = (await res.text()).replace(/\r?\n[ \t]/g, '');
    list = text.split('BEGIN:VEVENT').slice(1).map((e) => {
      const d = e.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/);
      const name = e.match(/SUMMARY:(.*)/)?.[1].trim().replace(/\\(.)/g, '$1');
      return d && name ? { date: `${d[1]}-${d[2]}-${d[3]}`, name } : null;
    }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  } catch (e) {
    console.warn('Tyohar calendar nahi mila:', e.message);
  }
  return new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } });
}
