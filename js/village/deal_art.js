// Small illustrated covers. The palette and linework follow the village phone.
window.KubachiDealCover=key=>{
  const car=(x,y,k,c)=>`<g transform="translate(${x} ${y}) scale(${k})" stroke="#18162b" stroke-width="2.6" stroke-linejoin="round"><path d="M-39-5l11-20q28-6 54 0L39-5l5 8v22h-88V3Z" fill="${c}"/><path d="M-32-7l7-15q25-4 49 0L32-7Z" fill="#24324b"/><path d="M-15-20L-26-10h8l10-10m4 0L-14-10" fill="#fff" opacity=".22" stroke="none"/><path d="M-42-2h22l3 11h-25zm84 0H20L17 9h25z" fill="#ff543c"/><path d="M-35 22v9m70 0v-9" stroke-width="12"/><path d="M-12 9h24" stroke="#ffeab9" stroke-width="7"/><path d="M-40 19h80"/></g>`;
  const art={
    fridge:`<g transform="translate(254 53) rotate(10)" stroke="#262336" stroke-width="3" stroke-linejoin="round">
      <path d="M-35 31V-39h64v76h-70" fill="#9abeb7"/><rect x="-19" y="-40" width="50" height="76" rx="4" fill="#ffefc5"/>
      <path d="M-36-14h67m-38-16v9m0 16v19" stroke-linecap="round"/><path d="M-34 18h65" stroke="#b84237" stroke-width="8"/>
      <circle cx="13" cy="-27" r="6" fill="#e24f42"/><path d="M11-31l4-7 6 4" stroke="#497e66" fill="none"/>
      <path d="M-49-33h9v73h74" fill="none" stroke="#ffb331" stroke-width="5"/><circle cx="-34" cy="38" r="9" fill="#20253b"/><circle cx="-34" cy="38" r="4" fill="#b3d2c1"/>
      </g>`,
    power:`<g transform="translate(255 49)" stroke="#241f3a" stroke-width="3.5"><circle r="43" fill="#e9b55b" opacity=".23"/>
      <path d="M-12 26C-11 13-27 13-27-6a27 27 0 0 1 54 0c0 18-15 20-15 32z" fill="#ffdb72"/>
      <path d="M-12 25h24v13L6 44H-6l-6-6z" fill="#c2d6d3"/><path d="M-9 33H9M3-23L-11 1H0l-4 17L11-6H1Z" fill="#f37443"/>
      <path d="M-36-8h-12m96 0H36m-66-22-9-9m69 9 9-9m-72 49-10 6m77-6 10 6" stroke="#ffe89b" stroke-linecap="round"/></g>`,
    setup:car(233,37,.79,'#eeefdb')+car(270,67,.94,'#e1e3cc'),
    master:`<g transform="translate(250 56) rotate(-23)" stroke="#1b2036" stroke-width="3"><ellipse rx="48" ry="33" fill="#1e3b50"/><ellipse rx="44" ry="31" stroke="#e9e9d8" stroke-width="10" fill="none"/>
      <path d="M-49 0Q0 57 49 0V15Q0 73-49 15Z" fill="#b6c8c8"/><g transform="translate(0 26)"><path d="M-25 0L0-27 25 0 0 24Z" fill="#e8e7d2"/>
      <path d="M-15 0L0-16 15 0 0 14Z" fill="#2bb0ae"/><circle r="4" fill="#f5d276"/></g><path d="M8-40l6 10 11 1-10 5-2 12-6-10-10-2 9-5Z" fill="#fff2b0" stroke="none"/></g>`,
    ram:`<g transform="translate(253 58)" stroke="#271e2c" stroke-width="3" stroke-linecap="round">
      <path d="M-26-24Q0-45 26-24L13 28Q0 46-13 28Z" fill="#443044"/>
      ${[-1,1].map(k=>`<g transform="scale(${k} 1)"><path d="M13-22Q23-42 41-30C66-9 37 23 23 6Q15-9 31-13" fill="none" stroke="#291f32" stroke-width="19"/><path d="M13-22Q23-42 41-30C66-9 37 23 23 6Q15-9 31-13" fill="none" stroke="#ffcf77" stroke-width="12"/><path d="M9-2l5-3" stroke="#fff1cd" stroke-width="5"/></g>`).join('')}
      <path d="M-10 19Q0 14 10 19L0 28Z" fill="#d98777"/><path d="M-21-19C-28-29-20-39-12-36Q0-46 12-36C25-39 29-19 19-16Q14-8 7-14Q-2-5-9-14Q-18-9-21-19" fill="#fff0d4"/></g>`,
    trail:'<path d="M154 108L330 45V110H154Z" fill="#764234"/><path d="M325 45L165 106" stroke="#cf8147" stroke-width="7"/><g transform="rotate(-21 255 61)">'+car(255,60,1.14,'#5e9477')+'<circle cx="255" cy="68" r="20" fill="#19182a"/><circle cx="255" cy="68" r="10" fill="#617580"/><circle cx="255" cy="68" r="6" fill="#26223a"/></g>',
    rescue:`<g transform="translate(255 60) rotate(-13)" stroke="#262336" stroke-width="2">
      <path d="M-41 -9l11-25h53l12 22 17 7v25h-98V-5z" fill="#df873a"/>
      <path d="M-32 -11l7-18H0v18zm39 0v-18h12l11 18z" fill="#2c485c"/>
      <path d="M-35-9H31M-40 7H48" stroke="#fdd599"/><path d="M-46 17H55" stroke-width="7"/>
      <circle cx="-24" cy="21" r="13" fill="#242235"/><circle cx="30" cy="21" r="13" fill="#242235"/>
      <path d="M-30 21h12m42 0h12" stroke="#d7a387" stroke-width="12"/><path d="M46 1h8" stroke="#ffe0a2" stroke-width="9"/>
      <path d="M-46 13q-25 16-35-7" fill="none" stroke="#dbc8a7" stroke-width="4"/></g>`,
    service:`<g transform="translate(251 59) rotate(37)" stroke="#263251" stroke-width="3">
      <path d="M-10-10L-12 32Q0 49 12 32L10-10Q34-25 9-44V-26H-9V-44Q-34-25-10-10Z" fill="#f8d987"/>
      <circle cy="28" r="5" fill="#4a4652"/></g>`,
    derby:`<g transform="translate(253 57) rotate(16)" stroke="#272a34" stroke-width="2.4">
      <circle r="41" fill="#fff1d2"/><path d="M-40-7L-26-16-20-35M-20 35L-25 19-40 12M-26-16L-13-7M-25 19L-11 13M21-36L21-21 40-9M21-21L13-6M22 34L22 18 40 7M22 18L11 10M0 40L0 30" fill="none"/>
      <path d="M0-17L17-5 10 14H-10L-17-5ZM-34-21L-25-15 -18-34ZM-33 20L-26 20-20 33ZM20 33L22 19 34 19ZM22-35L20-21 32-19ZM-12 38L0 31 12 38Z" fill="#2b3447"/></g>`,
    festival:`<g transform="translate(254 62) rotate(6)" stroke="#58233b" stroke-width="2">
      <path d="M-9-24Q0-60 9-24" fill="none"/><rect x="-17" y="-35" width="34" height="70" rx="5" fill="#f8b13f"/>
      <rect x="-28" y="-27" width="56" height="54" rx="15" fill="#e24f42"/>
      <ellipse rx="18" ry="27" fill="#ff9851"/><ellipse rx="9" ry="26" fill="#ffe183"/>
      <path d="M-8 36v8M0 36v10M8 36v8" stroke="#ee7a4f" stroke-width="4"/>
      <path d="M-51 -21h15m-7-8v16M37 9h15m-8-7v14M28-31h10m-5-5v10" stroke="#fff2b0" stroke-width="3"/></g>`,
    case:`<g transform="translate(254 62) rotate(-13)" stroke="#341f26" stroke-width="2">
      <path d="M-14 -18v-13q0-5 5-5H9q5 0 5 5v13" fill="none" stroke="#291d27" stroke-width="6"/>
      <rect x="-47" y="-25" width="94" height="58" rx="8" fill="#521e25"/><rect x="-47" y="-28" width="94" height="54" rx="7" fill="#aa4731"/>
      <path d="M-44 -20h88v37h-88z" stroke="#ed9160" fill="#943629" stroke-dasharray="2 2"/>
      <path d="M-46 -14h92" stroke="#58262c"/><path d="M-27 -28v55M28 -28v55" stroke="#56242a" stroke-width="8"/>
      <path d="M-32 -17h10v10h-10zM23 -17h10v10H23zM-5 -16H5v9H-5z" fill="#ffc970" stroke-width="1"/>
      <g transform="translate(1 6) rotate(24)"><path d="M-14 -5h28v12h-28z" fill="#fff3cd" stroke-width="1"/><path d="M-10 -1h15M-10 3H1" stroke-width="1"/></g></g>`,
    sofa:`<g transform="translate(250 67) rotate(-7)" stroke="#432332" stroke-width="2">
      <path d="M-39 14v15m76-15v15" stroke-width="6"/><rect x="-48" y="-28" width="96" height="43" rx="12" fill="#a73243"/>
      <rect x="-43" y="-31" width="42" height="37" rx="9" fill="#dc5354"/><rect x="0" y="-31" width="43" height="37" rx="9" fill="#df5b56"/>
      <path d="M-36 -17q9-17 27-9M6 -23q10-8 26-4" fill="none" stroke="#ff9b70"/>
      <rect x="-46" y="0" width="92" height="21" rx="6" fill="#982d41"/><rect x="-43" y="-3" width="86" height="15" rx="6" fill="#fb835e"/>
      <path d="M0 -3v15"/><rect x="-57" y="-14" width="20" height="36" rx="7" fill="#b23943"/><rect x="37" y="-14" width="20" height="36" rx="7" fill="#b23943"/>
      <path d="M-54 -6q7-10 14 0m80 0q7-10 14 0" fill="none" stroke="#ff8866"/>
      <path d="M19 -24l17 10-10 14-17-10z" fill="#f3bc61"/><path d="M14 -10l11-3-3 9" fill="#ffefc2"/></g>`,
    signal:`<g transform="translate(250 64) rotate(7)" stroke="#382a33" stroke-width="2.6"><path d="M20 0l21-67M-28-18v-15h54v15" fill="none"/>
      <rect x="-44" y="-23" width="88" height="53" rx="6" fill="#edb24d"/><rect x="-39" y="-18" width="78" height="42" rx="4" fill="#542c29"/>
      <circle cx="-16" cy="3" r="17" fill="#1e2732" stroke="#dd8451"/><circle cx="-16" cy="3" r="8" fill="#553735"/>
      <path d="M6-11h27" stroke="#ffedb4" stroke-width="6"/><path d="M21-15v9" stroke="#d64c32"/>
      <circle cx="12" cy="9" r="7" fill="#f9cf80"/><circle cx="29" cy="9" r="7" fill="#f9cf80"/></g>`,
    rush:`<g transform="translate(246 58) rotate(-17)" stroke="#843e29" stroke-width="2"><rect x="-42" y="-22" width="84" height="54" rx="3" fill="#ffd972"/>
      <path d="M-42 32L0-4l42 36" fill="#ffa643"/><path d="M-42-21L0 14l42-35" fill="#ffe998"/><circle cy="10" r="9" fill="#b63030"/></g>`,
    cake:`<g transform="translate(250 60) rotate(6)" stroke="#633945" stroke-width="2">
      <path d="M-47 32H47" stroke="#fba75d" stroke-width="6"/>
      <rect x="-40" y="3" width="80" height="28" rx="5" fill="#fab874"/><rect x="-27" y="-19" width="54" height="23" rx="4" fill="#ffd889"/>
      <path d="M-40 9q8 12 16 0t16 0t16 0t16 0t16 0M-26-12q7 12 14 0t14 0t14 0t12 0" fill="none" stroke-width="8" stroke="#fff4dd"/>
      <circle cy="-27" r="8" fill="#d53551"/><path d="M0 -33q1-9 12-10" fill="none"/></g>`,
    herd:`<g transform="translate(254 63) rotate(-5)" stroke="#322334" stroke-width="3">
      <path d="M-25 5v30m36-30v30" stroke-width="7"/><path d="M-35-9q-5-16 13-16 8-14 21-4 18-11 24 6 22 1 11 19 9 14-9 19-4 13-22 6-14 12-24-1-20 6-17-12-14-12 3-17" fill="#fff2d6"/>
      <g fill="#282137"><path d="M-27-15q-24-14-23 5 3 12 21 2m25-6q24-14 23 5-3 12-21 2"/><ellipse cx="-15" cy="-4" rx="17" ry="22"/></g>
      <path d="M-26-23q10-6 21 0" stroke="#fff9de" stroke-width="11"/><circle cx="-22" cy="-7" r="3" fill="white" stroke="none"/><circle cx="-9" cy="-7" r="3" fill="white" stroke="none"/></g>`
  };
  const dusk=['case','signal','rush','festival','service','power','master','setup'].includes(key);
  return `<svg viewBox="0 0 330 110" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <rect width="330" height="110" fill="${dusk?'#46558a':'#76b4b1'}"/>
    <circle cx="261" cy="44" r="38" fill="${dusk?'#ffe9b7':'#ffe094'}"/>
    <path d="M0 64L58 21l28 12 21-9 19 8 40-20 23 10 14-4 52 45 38-27 21-6 16-14v94H0" fill="${dusk?'#916587':'#51968c'}"/>
    <path d="M0 56l41-15 93 23 42-19 39 15 37 10 78-31v72H0" fill="${dusk?'#493960':'#296261'}"/>
    <path d="M95 92l17-18h12V63h11V52h13v9h9V40l7-7 7 7v32h9V60h13v17h14v-7h14v10h14v31H95m147-5 53-27V65h13V55h12V40h10v70h-88" fill="#201f35"/>
    <path d="M159 45h2m4 0h2m-30 13h4m43 10h4m-7 6h4m130-10h3m8-16h3" stroke="#ffcc72" stroke-width="3"/>
    <ellipse cx="249" cy="95" rx="66" ry="9" fill="#171929" opacity=".6"/>${art[key]||''}</svg>`;
};
