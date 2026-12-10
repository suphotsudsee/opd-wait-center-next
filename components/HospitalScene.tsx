/** ภาพเวกเตอร์ของอาคารผู้ป่วยนอก วาดครั้งเดียวบนเซิร์ฟเวอร์ */
export default function HospitalScene() {
  return (
    <svg className="campus" viewBox="0 0 560 174" role="img" aria-label="อาคารโรงพยาบาลและรถพยาบาลท่ามกลางต้นไม้">
      <defs>
        <linearGradient id="glass" x2=".7" y2="1">
          <stop stopColor="#68d4d6" /><stop offset="1" stopColor="#238aab" />
        </linearGradient>
        <linearGradient id="leaves" x2=".25" y2="1">
          <stop stopColor="#9be2a9" /><stop offset="1" stopColor="#28ae91" />
        </linearGradient>
        <g id="tree">
          <path fill="url(#leaves)" d="M-17 0C-17-16-11-39 0-39S17-16 17 0A17 17 0 1 1-17 0" />
          <path d="M0 35V-18M0-1l-8-8m8 17 9-10" fill="none" stroke="#1b847a" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <g id="bush" fill="#55c7a1">
          <path d="M0 0a14 14 0 0 1 21-12 18 18 0 0 1 34 0A12 12 0 0 1 73 0Z" />
        </g>
        <g id="wing">
          <rect width="94" height="88" fill="#f8ffff" />
          <path fill="#afe1e4" d="M0 0h94v8H0zM0 76h94v12H0z" />
          {[14, 35, 56].map(y => <g key={y}>
            <rect x="8" y={y} width="80" height="14" rx="1" fill="url(#glass)" />
            <path d={`M27 ${y}v14m20-14v14m20-14v14`} stroke="#e0f5fa" strokeWidth="3" />
          </g>)}
          <rect x="-3" y="-3" width="100" height="6" rx="2" fill="#218f96" />
        </g>
      </defs>
      <circle cx="339" cy="146" r="142" fill="#9ee4de" opacity=".4" />
      <path d="M0 174Q64 159 99 113T239 96Q406 151 469 88Q520 42 560 60V174" fill="#92dace" opacity=".5" />
      <g fill="#fff" opacity=".85">
        <path d="M81 68a12 12 0 0 1 15-11 19 19 0 0 1 37-4 15 15 0 0 1 21 15Z" />
        <path d="M407 38a10 10 0 0 1 14-9 14 14 0 0 1 27 1 9 9 0 0 1 13 8Z" />
      </g>
      <path d="M176 34q6-2 10 4 4-7 10-6m-39 17q5-2 8 3 3-5 8-5" fill="none" stroke="#47abab" strokeWidth="2" strokeLinecap="round" />
      <path d="M42 162h25v-29h23V98h31v30h15V83h24V61h26v88h246V89h26v16h19V58h30v43h8V77h36v50h9v47H42Z" fill="#95d2d6" opacity=".55" />
      <path d="M22 174Q86 137 178 149T365 148Q474 132 560 144v30Z" fill="#80d9b4" />
      <use href="#wing" x="171" y="73" /><use href="#wing" x="352" y="73" />
      <path d="M346 32h26v129h-26zM446 73h13v88h-13z" fill="#8bcad2" />
      <rect x="248" y="25" width="105" height="136" fill="#faffff" />
      <rect x="242" y="21" width="118" height="7" rx="2" fill="#18898f" />
      <path d="M251 32h99" stroke="#dcf1f2" strokeWidth="6" />
      <path d="M300 40v24m-12-12h24" stroke="#0ba89a" strokeWidth="9" strokeLinejoin="round" />
      <rect x="259" y="76" width="83" height="42" rx="2" fill="url(#glass)" />
      <path d="M280 76v42m20-42v42m21-42v42m-62-21h83" stroke="#e3f6fc" strokeWidth="3" />
      <path fill="#92d6dd" d="M254 129h92v32h-92z" />
      <path fill="#186679" d="M273 131h55v30h-55z" />
      <path d="M301 132v29" stroke="white" strokeWidth="3" />
      <path d="M240 124h121v9H240z" fill="#08767d" />
      <path d="M240 124l10-7h102l9 7Z" fill="#39c7b5" />
      <path d="M249 133v28m102-28v28" stroke="#fff" strokeWidth="7" />
      <path d="M201 174l63-13h77l41 13" fill="#dbefea" />
      <use href="#tree" transform="translate(145 120) scale(1.28)" />
      <use href="#tree" transform="translate(106 136) scale(.83)" />
      <use href="#tree" transform="translate(467 119) scale(1.35)" />
      <use href="#tree" transform="translate(508 132) scale(.95)" />
      <use href="#bush" x="51" y="168" /><use href="#bush" x="146" y="164" /><use href="#bush" x="438" y="169" />
      <use href="#bush" transform="translate(504 173) scale(1.18)" />
      <g transform="translate(354 119)">
        <ellipse cx="42" cy="45" rx="48" ry="3" fill="#438f87" opacity=".35" />
        <rect x="52" y="-4" width="12" height="7" rx="2" fill="#ff715d" />
        <path d="M2 37V5q0-5 5-5h48q6 0 9 4l11 15 9 3q4 1 4 6v9Z" fill="#fff" />
        <path d="M55 5h5l11 15H55ZM35 5h15v15H35z" fill="#346e86" />
        <path d="M2 27h85" stroke="#ff7968" strokeWidth="4" />
        <path d="M19 6v16m-8-8h16" stroke="#ff7968" strokeWidth="5" />
        {[18, 69].map(x => <g key={x}><circle cx={x} cy="37" r="8" fill="#245066" /><circle cx={x} cy="37" r="3.5" fill="#d4eff3" /></g>)}
      </g>
    </svg>
  );
}
