const images = {
  grid: `<g transform="translate(97 9) skewX(-22)">
    <rect x="0" y="0" width="86" height="80" rx="11" fill="#35316e" stroke="#8274ec" stroke-width="1.5"/>
    <g fill="#6055ac"><rect x="8" y="8" width="20" height="19" rx="4"/><rect x="33" y="8" width="20" height="19" rx="4"/><rect x="58" y="8" width="20" height="19" rx="4"/><rect x="8" y="31" width="20" height="19" rx="4"/><rect x="33" y="31" width="20" height="19" rx="4"/><rect x="58" y="31" width="20" height="19" rx="4"/><rect x="8" y="54" width="20" height="19" rx="4"/><rect x="33" y="54" width="20" height="19" rx="4"/><rect x="58" y="54" width="20" height="19" rx="4"/></g>
    <g fill="#ada0ff"><rect x="58" y="8" width="20" height="19" rx="4"/><rect x="33" y="31" width="20" height="19" rx="4"/><rect x="8" y="54" width="20" height="19" rx="4"/></g></g>`,
  sequence: `<path d="M71 69 112 26l45 42 23-41" stroke="#73e8b4" stroke-width="1.2" fill="none" stroke-dasharray="4 4"/>
    <g stroke-width="1.5"><circle cx="72" cy="69" r="13" fill="#185842" stroke="#4da987"/><circle cx="112" cy="27" r="21" fill="#76ebbc" stroke="#9cf0ca"/><circle cx="155" cy="67" r="14" fill="#397c62" stroke="#6fd4a7"/><circle cx="181" cy="27" r="9" fill="#256a50" stroke="#59a585"/></g>
    <path d="M112 16q0 11-11 11 11 0 11 11 0-11 11-11-11 0-11-11Z" fill="#193f35"/><path d="m72 63 6 7-6 5-6-5zm83-4 6 11h-12z" fill="#9ce8c6"/>`,
  cards: `<g transform="translate(89 12) rotate(-17 25 40)">
    <rect width="50" height="75" rx="7" fill="#482748" stroke="#d676a9" stroke-width="1.5"/><path fill="none" stroke="#916080" d="M6 8h38v59H6z"/><path fill="#ed9fce" d="m25 27 10 11-10 11-10-11z"/></g>
    <g transform="translate(125 12) rotate(15 25 40)">
    <rect width="50" height="75" rx="7" fill="#ed9fce" stroke="#ffcae7" stroke-width="1.5"/><path fill="none" stroke="#b76d9c" d="M6 8h38v59H6z"/><path fill="#55334f" d="M25 20q0 18-14 18 14 0 14 18 0-18 14-18-14 0-14-18Z"/></g>`,
  number: `<g transform="translate(49 24) rotate(-7 77 23)">
    <rect width="155" height="48" rx="12" fill="#47301f" stroke="#b17950" stroke-width="1.5"/>
    <text x="12" y="33" fill="#ffbd78" font-family="monospace" font-weight="700" font-size="27" letter-spacing="5">0 7 2</text><path d="M131 13v22" stroke="#ffc477" stroke-width="2"/></g>`,
  maze: `<g transform="translate(88 10) skewX(-13)"><rect width="84" height="79" rx="9" fill="#122e4e" stroke="#4e8bb9" stroke-width="1.5"/>
    <path d="M7 21h70m-70 19h70m-70 19h70M21 7v65m21-65v65m21-65v65" stroke="#376083" fill="none"/>
    <path d="M10 68h23V49h20V30h19V12" stroke="#91d4ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="10" cy="68" r="5" fill="#f5a665"/><path d="M72 6h17l-5 6 5 6H72" fill="#9bd8ff"/></g>`,
  objects: `<g transform="translate(70 12)"><rect width="110" height="74" rx="11" fill="#19392d" stroke="#428a65"/>
    <path d="M37 10v54m36-54v54M9 37h92" stroke="#4e8466" stroke-dasharray="3 4"/>
    <circle cx="20" cy="20" r="7" fill="#91e4a9"/><path d="m56 12 8 8-8 8-8-8z" fill="#eeab94"/><path d="m92 13 9 15H83z" fill="#a8d49a"/>
    <path d="m20 46 9 15H11z" fill="#73b58f"/><rect x="49" y="47" width="14" height="14" rx="3" fill="#559a77"/><circle cx="91" cy="54" r="8" fill="none" stroke="#bbeccd" stroke-width="2" stroke-dasharray="3 3"/></g>`,
  color: `<g transform="translate(94 10) skewX(-15)"><rect width="78" height="78" rx="11" fill="#3d2b57" stroke="#9563bf"/>
    <rect x="7" y="7" width="29" height="29" rx="6" fill="#e48ce5"/><rect x="42" y="7" width="29" height="29" rx="6" fill="#779cff"/>
    <rect x="7" y="42" width="29" height="29" rx="6" fill="#8fe7b0"/><rect x="42" y="42" width="29" height="29" rx="6" fill="#ffbc83"/>
    <circle cx="21" cy="21" r="5" fill="#622e64"/><path d="m56 16 6 10H50zm-34 34 6 6-6 6-6-6zm30 1h10v10H52z" fill="#37495e"/></g>`,
  sound: `<g transform="translate(67 20) rotate(-8 60 30)"><rect width="119" height="62" rx="9" fill="#254c54" stroke="#65b5b6"/>
    <g fill="#a8e4e2"><rect x="7" y="8" width="18" height="46" rx="3"/><rect x="28" y="8" width="18" height="46" rx="3"/><rect x="49" y="8" width="18" height="46" rx="3"/><rect x="70" y="8" width="18" height="46" rx="3"/><rect x="91" y="8" width="18" height="46" rx="3"/></g>
    <g fill="#263f50"><rect x="20" y="7" width="12" height="28" rx="2"/><rect x="41" y="7" width="12" height="28" rx="2"/><rect x="83" y="7" width="12" height="28" rx="2"/></g><path d="M31 48h12" stroke="#276b75" stroke-width="2"/></g>`,
};

export function thumbnail(game) {
  return `<svg viewBox="0 0 260 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="${game.color}" opacity=".15"><ellipse cx="130" cy="56" rx="91" ry="35"/><ellipse cx="130" cy="56" rx="110" ry="43"/></g>
    <path fill="${game.color}" opacity=".65" d="M54 24h2v8h-2zM51 27h8v2h-8zM200 66h2v8h-2zM197 69h8v2h-8z"/>
    ${images[game.id]}</svg>`;
}
