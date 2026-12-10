/** ภาพในแต่ละช่วงใช้สีเดียวกับส่วนของกราฟ */
export default function StageArt({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="32" cy="56" rx="25" ry="3" fill="currentColor" opacity=".16" />
      {index === 0 && (
        <>
          <rect x="6" y="13" width="43" height="37" rx="5" fill="#f9ffff" stroke="#3891bb" strokeWidth="2" />
          <path d="M6 23v-5a5 5 0 0 1 5-5h33a5 5 0 0 1 5 5v5Z" fill="#52afe3" />
          <path d="M16 8v9m23-9v9" stroke="#275577" strokeWidth="4" />
          {[15, 24, 33].map(x => <path key={x} d={`M${x} 30h2m-2 9h2`} stroke="#82bedc" strokeWidth="5" />)}
          <circle cx="45" cy="42" r="14" stroke="#0c9891" strokeWidth="4" fill="white" />
          <path d="M45 34v9l6 3" fill="none" stroke="#225976" strokeWidth="3" />
        </>
      )}
      {index === 1 && (
        <>
          <rect x="11" y="9" width="38" height="47" rx="5" fill="#7566c3" />
          <rect x="15" y="13" width="30" height="39" rx="2" fill="#fff" />
          <rect x="22" y="6" width="16" height="9" rx="3" fill="#ac9bf4" />
          <path d="M30 21v10m-5-5h10" stroke="#15ac9b" strokeWidth="4" />
          <path d="M21 37h17m-17 7h10" stroke="#b9b2de" strokeWidth="3" />
          <path d="M38 50l1-8 14-18 6 5-14 18Z" fill="#f7ad4c" />
          <path d="M38 50l1-8 6 5Z" fill="#3e497b" />
        </>
      )}
      {index === 2 && (
        <>
          <path d="M8 55v-5q0-15 24-15t24 15v5Z" fill="#fff" stroke="#62c1b5" strokeWidth="2" />
          <path d="M23 35l9 20 9-20" fill="#129e95" />
          <rect x="27" y="27" width="10" height="13" rx="5" fill="#edaa81" />
          <rect x="19" y="10" width="26" height="25" rx="12" fill="#ffc59c" />
          <path d="M18 23Q13 7 32 6q17-1 14 17l-9-8q-7 6-19 8" fill="#284759" />
          <path d="M27 24v1m10-1v1m-8 4q3 2 6 0" stroke="#62473f" strokeWidth="1.8" fill="none" />
          <path d="M23 35q-10 14-3 15t3-9m17-6q7 3 6 11" stroke="#286982" strokeWidth="2.3" fill="none" />
          <circle cx="46" cy="48" r="4" fill="#218882" />
        </>
      )}
      {index === 3 && (
        <>
          <path d="M10 22h36l4 33H6Z" fill="#fff6dc" stroke="#e29340" strokeWidth="2" />
          <path d="M18 23v-6a10 10 0 0 1 20 0v6" stroke="#cb793e" strokeWidth="4" fill="none" />
          <path d="M25 31v15m-7.5-7.5h15" stroke="#0fa993" strokeWidth="6" />
          <g transform="rotate(38 48 43)">
            <rect x="40" y="27" width="16" height="32" rx="8" fill="#e7f6ff" stroke="#589aba" strokeWidth="2" />
            <path d="M40 43v-8a8 8 0 0 1 16 0v8Z" fill="#ff8268" />
          </g>
        </>
      )}
    </svg>
  );
}
