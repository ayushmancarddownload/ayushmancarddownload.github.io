// Build ke waqt Google Calendar (India holidays, Hindi) se tyohar lata hai
const URL_ICS = 'https://calendar.google.com/calendar/ical/hi.indian%23holiday%40group.v.calendar.google.com/public/basic.ics';

// 2027 ki list (tithi wale tyohar panchang ke hisaab se thoda alag ho sakte hain)
const Y2027 = '01-14 लोहड़ी|01-15 मकर संक्रांति, पोंगल|01-26 गणतंत्र दिवस|02-11 वसंत पंचमी|03-06 महाशिवरात्रि|03-21 होलिका दहन|03-22 होली|04-14 अंबेडकर जयंती|04-15 राम नवमी|04-20 हनुमान जयंती|05-01 मज़दूर दिवस|05-09 अक्षय तृतीया|06-13 गंगा दशहरा|06-21 योग दिवस|07-18 गुरु पूर्णिमा|08-04 हरियाली तीज|08-06 नाग पंचमी|08-15 स्वतंत्रता दिवस|08-17 रक्षाबंधन|08-25 जन्माष्टमी|09-04 गणेश चतुर्थी|09-05 शिक्षक दिवस|09-30 नवरात्रि शुरू|10-02 गांधी जयंती|10-09 दशहरा|10-18 करवा चौथ|10-27 धनतेरस|10-29 दीवाली|10-30 गोवर्धन पूजा|10-31 भाई दूज|11-04 छठ पूजा|11-14 गुरु नानक जयंती, बाल दिवस|12-25 क्रिसमस'
  .split('|').map((x) => ({ date: '2027-' + x.slice(0, 5), name: x.slice(6) }));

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
  // 2027 me Google se sirf chand wale tyohar (Eid, Muharram) jodte hain
  list = [...list.filter((f) => !f.date.startsWith('2027') || /ईद|मुहर्रम/.test(f.name)), ...Y2027]
    .sort((a, b) => a.date.localeCompare(b.date));
  return new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } });
}
