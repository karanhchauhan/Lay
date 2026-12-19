// First-party comparison experiment. No provider adapter or account data enters this module.
export const CARD_KINDS = ['together', 'music', 'films', 'animanga'] as const;
export const CARD_THEMES = ['lilac', 'afterglow', 'paper'] as const;
export const CARD_FORMATS = ['story', 'square'] as const;
export const CARD_DESIGNS = ['orbit','mixtape','constellation','ticket','split','ripple'] as const;
export type CardDesign = typeof CARD_DESIGNS[number];
export const CARD_DESIGN_LABELS:Record<CardDesign,string>={orbit:'Orbit',mixtape:'Mixtape',constellation:'Star chart',ticket:'Ticket for two',split:'Two worlds',ripple:'Ripple'};
export type CardKind = typeof CARD_KINDS[number];
export type CardTheme = typeof CARD_THEMES[number];
export type CardFormat = typeof CARD_FORMATS[number];
export type CardOptions = { kind: CardKind; theme: CardTheme; format: CardFormat; design?: CardDesign };
export const CARD_LABELS: Record<CardKind, string> = { together: 'All interests', music: 'Music', films: 'Films', animanga: 'Anime + manga' };
export const DEFAULT_CARD: CardOptions = { kind: 'together', theme: 'lilac', format: 'story', design:'orbit' };
export type Pick = { id: string; title: string };
export function comparePicks(left: readonly Pick[], right: readonly Pick[]) {
  const unique = (items: readonly Pick[]) => new Map(items.filter(item => typeof item.id === 'string' && item.id.trim() && typeof item.title === 'string' && item.title.trim()).map(item => [item.id.trim(), item.title.trim()]));
  const a = unique(left), b = unique(right);
  const shared = [...a].filter(([id]) => b.has(id)).map(([id, title]) => ({ id, title }));
  const union = new Set([...a.keys(), ...b.keys()]).size;
  // Replaceable research threshold, not a validated production compatibility score.
  return { shared, union, score: a.size >= 5 && b.size >= 5 ? Math.round(shared.length / union * 100) : null };
}
const SAMPLE_NAMES: Record<Exclude<CardKind, 'together'>, string[]> = {
  music: ['Half Past Moon', 'Velvet Rain', 'Window Seat', 'Low Tide Radio', 'Soft Static', 'Garden Echo', 'Neon Paper', 'Sunday Orbit'],
  films: ['The Quiet Planet', 'Paper Cinema', 'Letters to June', 'A Very Small Universe', 'Midnight Bicycle', 'The Last Lemon', 'Blue Hotel', 'Little Elsewhere', 'After the Credits'],
  animanga: ['Daylight Arc', 'Cloud Post Office', 'Pocket Comet', 'The Moss Library', 'Lantern District', 'Summer Signal', 'Quiet Hero', 'Paper Dragon'],
};
function picks(kind: Exclude<CardKind, 'together'>, ids: number[]): Pick[] { return ids.map(id => ({ id: kind + ':' + id, title: SAMPLE_NAMES[kind][id] })); }
export function sampleComparison(kind: CardKind) {
  if (!CARD_KINDS.includes(kind)) throw new Error('Unknown sample category.');
  const categories = (['music', 'films', 'animanga'] as const).filter(value => kind === 'together' || value === kind);
  const rows = categories.map(category => {
    const ids = category === 'music' ? [[0,1,2,3,4,5,6], [0,1,2,3,4,5,7]] : category === 'films' ? [[0,1,2,3,4,5,6,7], [0,1,2,3,4,5,8]] : [[0,1,2,3,4,5], [0,1,2,3,6,7]];
    return { category, ...comparePicks(picks(category, ids[0]), picks(category, ids[1])) };
  });
  const scored = rows.filter(row => row.score !== null);
  return { sample: true as const, score: scored.length ? Math.round(scored.reduce((sum, row) => sum + row.score!, 0) / scored.length) : null, rows,
    shared: kind === 'together' ? rows.map(row => ({ ...row.shared[0], category: row.category })) : rows[0].shared.slice(0, 3).map(pick => ({ ...pick, category: rows[0].category })),
  };
}
export function cardSize(format: CardFormat) {
  if (!CARD_FORMATS.includes(format)) throw new Error('Unknown card format.');
  return { width: 1080, height: format === 'story' ? 1920 : 1080 };
}
const palettes: Record<CardTheme, { bg: string; ink: string; accent: string; soft: string; panel: string }> = {
  lilac: { bg: '#EAE0F7', ink: '#332044', accent: '#8356B2', soft: '#D2BDEA', panel: '#FBF7FF' },
  afterglow: { bg: '#302039', ink: '#F6EAFB', accent: '#DDB2EF', soft: '#654372', panel: '#432C50' },
  paper: { bg: '#FBF6EE', ink: '#3B2A44', accent: '#875DA1', soft: '#E5D8ED', panel: '#F0E7F6' },
};
const esc = (s: string) => s.replace(/[&<>"']/g, value => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[value]!);

// Deliberately accepts presentation enums only. Real aliases, coordinates, account/provider
// IDs, listening history and arbitrary supplied scores cannot be put in an export.
export function renderSampleCard(options: CardOptions): string {
  if (!CARD_THEMES.includes(options.theme) || !CARD_KINDS.includes(options.kind) || !CARD_DESIGNS.includes(options.design??'orbit')) throw new Error('Unknown sample design.');
  if(options.design&&options.design!=='orbit')return renderNewLayout(options);
  const { width, height } = cardSize(options.format), p = palettes[options.theme];
  const data = sampleComparison(options.kind), story = options.format === 'story';
  const text = (x: number, y: number, size: number, value: string, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${p.ink}" ${extra}>${esc(value)}</text>`;
  const face = (x: number, y: number, frog: boolean) => `<g transform="translate(${x} ${y}) rotate(${frog ? 9 : -9})"><rect x="-86" y="-94" width="172" height="176" rx="57" fill="${frog ? '#BDDBA9' : '#C7ABE2'}" stroke="${p.ink}" stroke-width="3"/>${frog ? '<circle cx="-34" cy="-28" r="29" fill="#89AF78"/><circle cx="34" cy="-28" r="29" fill="#89AF78"/>' : '<path d="M-65 4V-65L-20 -35H20L65 -65V4Z" fill="#A784C9"/>'}<rect x="-68" y="-28" width="136" height="100" rx="48" fill="${frog ? '#89AF78' : '#A784C9'}"/><circle cx="-26" cy="12" r="6" fill="#332044"/><circle cx="26" cy="12" r="6" fill="#332044"/><path d="M-18 40Q0 57 18 40" fill="none" stroke="#332044" stroke-width="5" stroke-linecap="round"/><circle cx="-46" cy="35" r="10" fill="#E6A5BB"/><circle cx="46" cy="35" r="10" fill="#E6A5BB"/></g>`;
  const faceY = story ? 665 : 422, picksY = story ? 1235 : 765;
  const rows = data.shared.map((pick, i) => {
    const y = picksY + (story ? 115 : 48) + i * (story ? 84 : 51);
    return text(110, y, story ? 25 : 21, String(i + 1).padStart(2, '0'), 'opacity=".6"') + text(176, y, story ? 33 : 28, pick.title, 'font-weight="700"') + (story ? text(176, y + 34, 22, CARD_LABELS[pick.category].toUpperCase(), 'letter-spacing="3" opacity=".7"') : '');
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g font-family="sans-serif"><rect width="1080" height="${height}" fill="${p.bg}"/>
<path d="M-90 ${height * .5}Q540 ${height * .2} 1170 ${height * .7}" fill="none" stroke="${p.soft}" stroke-width="230" opacity=".65"/>
<rect x="30" y="30" width="1020" height="${height - 60}" rx="42" fill="none" stroke="${p.ink}" stroke-opacity=".22" stroke-width="2"/>
${text(72, 120, 88, 'lay', 'font-weight="900" letter-spacing="-7"')}
<rect x="570" y="67" width="432" height="52" rx="26" fill="${p.ink}"/><text x="786" y="101" font-family="sans-serif" font-size="22" font-weight="700" text-anchor="middle" fill="${p.bg}">DESIGN SAMPLE · FICTIONAL</text>
${text(78, story ? 284 : 220, story ? 82 : 66, 'Different worlds.', 'font-weight="800" letter-spacing="-3"')}
${text(78, story ? 380 : 299, story ? 82 : 66, 'Common ground.', 'font-weight="800" letter-spacing="-3"')}
<ellipse cx="540" cy="${faceY}" rx="360" ry="${story ? 161 : 113}" fill="none" stroke="${p.accent}" stroke-width="3" stroke-dasharray="5 13"/>
${face(315, faceY, false)}${face(765, faceY, true)}${text(540, faceY + 14, 52, '+', 'text-anchor="middle"')}
${text(315, faceY + 125, 27, 'blue.dawn', 'text-anchor="middle" font-weight="700"')}${text(765, faceY + 125, 27, 'river.days', 'text-anchor="middle" font-weight="700"')}
${text(540, story ? 1062 : 690, story ? 262 : 168, String(data.score) + '%', 'text-anchor="middle" font-weight="900" letter-spacing="-12"')}
${text(540, story ? 1133 : 735, story ? 31 : 24, 'SAMPLE SHARED-PICKS OVERLAP', 'text-anchor="middle" letter-spacing="3"')}
<rect x="76" y="${picksY}" width="928" height="${story ? 376 : 207}" rx="30" fill="${p.panel}"/>
${story ? text(110, picksY + 52, 23, 'A FEW THINGS IN COMMON', 'letter-spacing="4" font-weight="700"') : ''}${rows}
${story ? text(80, height - 156, 30, CARD_LABELS[options.kind].toUpperCase(), 'font-weight="700" letter-spacing="3"') : text(78, 165, 21, CARD_LABELS[options.kind].toUpperCase(), 'font-weight="700" letter-spacing="3"')}
<path d="M80 ${height - 128}H1000" stroke="${p.ink}" stroke-width="2" stroke-dasharray="8 10" opacity=".4"/>
${text(80, height - 77, 24, 'Find your people. Be all of you.', 'font-weight="700"')}${text(1000, height - 77, 22, 'NOT CONNECTED', 'text-anchor="end" letter-spacing="2"')}
</g></svg>`;
}

function renderNewLayout(options:CardOptions):string{
  const {width,height}=cardSize(options.format),p=palettes[options.theme],story=options.format==='story',data=sampleComparison(options.kind),design=options.design!;
  const text=(x:number,y:number,size:number,label:string,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${p.ink}" ${extra}>${esc(label)}</text>`;
  const centre=story?660:800,scoreY=story?1250:650,picksY=story?1440:750;
  const score=text(540,scoreY,story?245:130,`${data.score}%`,'text-anchor="middle" font-weight="900" letter-spacing="-9"')+text(540,scoreY+(story?58:36),story?26:21,'SAMPLE SHARED-PICKS OVERLAP','text-anchor="middle" letter-spacing="3"');
  const names=text(540,story?1380:725,story?35:27,'blue.dawn × river.days','text-anchor="middle" font-weight="700"');
  let art='';
  if(design==='mixtape'){
    art=`<rect x="120" y="${centre-240}" width="840" height="${story?530:280}" rx="65" fill="${p.panel}" transform="rotate(-5 540 ${centre})"/><circle cx="540" cy="${centre-15}" r="${story?220:125}" fill="${p.ink}"/>`;
    for(const fraction of [.75,.9])art+=`<circle cx="540" cy="${centre-15}" r="${(story?220:125)*fraction}" fill="none" stroke="${p.soft}" stroke-width="2" opacity=".5"/>`;
    art+=`<circle cx="540" cy="${centre-15}" r="${story?65:42}" fill="${p.accent}"/><circle cx="540" cy="${centre-15}" r="12" fill="${p.panel}"/>`;
    for(let i=0;i<13;i++){const h=20+(i%5)*13;art+=`<rect x="${175+i*57}" y="${centre-260-h/2}" width="11" height="${h}" rx="5" fill="${p.accent}"/>`;}
  }else if(design==='constellation'){
    const stars=[[220,-150],[420,-220],[695,-185],[830,-10],[645,80],[360,30]];
    art+=`<path d="${stars.map(([x,y],i)=>`${i?'L':'M'}${x} ${centre+y*(story?1:.55)}`).join(' ')}" fill="none" stroke="${p.accent}" stroke-width="5"/>`;
    stars.forEach(([x,y],i)=>{const cy=centre+y*(story?1:.55);art+=`<circle cx="${x}" cy="${cy}" r="${i%2?25:38}" fill="${i%2?p.accent:p.panel}" stroke="${p.ink}" stroke-width="3"/>`;});
    art+=text(220,centre-235,22,'YOUR WORLDS','letter-spacing="4"')+text(660,centre+(story?100:0)+100,22,'A SHARED ORBIT','letter-spacing="4"');
  }else if(design==='ticket'){
    art=`<rect x="80" y="${centre-250}" width="920" height="${story?555:320}" rx="35" fill="${p.panel}"/><path d="M775 ${centre-225} V${centre+(story?280:50)}" stroke="${p.accent}" stroke-width="3" stroke-dasharray="10 13"/><circle cx="80" cy="${centre-70}" r="38" fill="${p.bg}"/><circle cx="1000" cy="${centre-70}" r="38" fill="${p.bg}"/>`;
    art+=text(135,centre-160,40,'ADMIT TWO','font-weight="800" letter-spacing="5"')+text(135,centre-83,27,'One conversation. Many shared worlds.');
    for(let i=0;i<23;i++)art+=`<rect x="${823+i*5}" y="${centre-165}" width="${i%3?2:4}" height="${story?330:190}" fill="${p.ink}"/>`;
    art+=text(135,centre+(story?190:25),30,CARD_LABELS[options.kind].toUpperCase(),'letter-spacing="3"');
  }else if(design==='split'){
    art=`<rect x="90" y="${centre-250}" width="425" height="${story?530:320}" rx="100" fill="${p.soft}" transform="rotate(-7 300 ${centre})"/><rect x="565" y="${centre-250}" width="425" height="${story?530:320}" rx="100" fill="${p.panel}" transform="rotate(7 780 ${centre})"/><path d="M295 ${centre-55} C350 ${centre-210} 700 ${centre+140} 780 ${centre-55}" fill="none" stroke="${p.accent}" stroke-width="12" stroke-linecap="round"/>`;
    art+=text(290,centre-90,94,'01','text-anchor="middle" font-weight="900"')+text(790,centre-90,94,'02','text-anchor="middle" font-weight="900"')+text(290,centre+5,26,'YOUR WORLD','text-anchor="middle" letter-spacing="3"')+text(790,centre+5,26,'THEIR WORLD','text-anchor="middle" letter-spacing="3"');
  }else{
    for(let i=0;i<5;i++)art+=`<ellipse cx="540" cy="${centre-50}" rx="${95+i*73}" ry="${(story?57:30)+i*(story?43:23)}" fill="none" stroke="${p.accent}" stroke-width="${i===0?32:3}" opacity="${1-i*.13}" transform="rotate(-12 540 ${centre-50})"/>`;
    art+=`<circle cx="${story?730:715}" cy="${centre-110}" r="${story?64:42}" fill="${p.panel}"/>`;
  }
  const title=design==='mixtape'?['Same wavelength.','Different playlists.']:design==='ticket'?['A ticket to','common ground.']:design==='constellation'?['A shared universe.','A new conversation.']:design==='split'?['Two worlds.','Something in common.']:['Start with a little','common ground.'];
  const picks=data.shared.map((pick,i)=>text(130,picksY+(story?70:45)+i*(story?72:44),story?31:25,`${String(i+1).padStart(2,'0')}   ${pick.title}`,'font-weight="700"')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="layBg" x2="1" y2="1"><stop stop-color="${p.bg}"/><stop offset="1" stop-color="${p.soft}"/></linearGradient></defs><g font-family="sans-serif"><rect width="1080" height="${height}" fill="url(#layBg)"/>${text(75,120,80,'lay','font-weight="900" letter-spacing="-6"')}<rect x="570" y="67" width="432" height="52" rx="26" fill="${p.ink}"/><text x="786" y="101" text-anchor="middle" font-size="22" font-weight="700" fill="${p.bg}">DESIGN SAMPLE · FICTIONAL</text>${text(80,story?295:220,story?72:53,title[0],'font-weight="800" letter-spacing="-2"')}${text(80,story?382:285,story?72:53,title[1],'font-weight="800" letter-spacing="-2"')}${story?art:`<g transform="translate(324 105) scale(.4)">${art}</g>`}${score}${names}<rect x="85" y="${picksY}" width="910" height="${story?270:190}" rx="34" fill="${p.panel}"/>${picks}${text(95,story?height-185:165,story?28:19,`${CARD_DESIGN_LABELS[design].toUpperCase()} / ${CARD_LABELS[options.kind].toUpperCase()}`,'letter-spacing="3"')}<path d="M80 ${height-135}H1000" stroke="${p.ink}" stroke-dasharray="8 12" stroke-opacity=".35"/>${text(80,height-77,24,'Find your people. Be all of you.','font-weight="700"')}${text(1000,height-77,22,'NOT CONNECTED','text-anchor="end" letter-spacing="2"')}</g></svg>`;
}
