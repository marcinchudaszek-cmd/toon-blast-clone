import React from 'react';

/** Where finished town pieces stand on the meadow (percent of the scene). */
const SPOTS = [[30, 47], [68, 45], [49, 43], [20, 54], [79, 53], [39, 51], [60, 51], [11, 47], [89, 46]];

/** Benek's garden: the backdrop of the menu and, blurred, of every level. */
export const Scene: React.FC<{ built?: string[]; quiet?: boolean }> = ({ built = [], quiet }) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ background: 'linear-gradient(180deg,#39a3f0 0%,#9fe0ff 45%,#dff6ff 60%)' }}>
    {!quiet && [[8, 60, 0], [22, 85, -30], [34, 70, -55]].map(([top, s, delay]) => (
      <div key={top} className="absolute left-0 animate-drift" style={{ top: `${top}%`, animationDuration: `${s}s`, animationDelay: `${delay}s` }}>
        <svg width="150" height="60" viewBox="0 0 150 60"><path d="M22 54a20 20 0 0 1 4-39 28 28 0 0 1 50-3 22 22 0 0 1 35 8 17 17 0 0 1 14 34z" fill="#fff" opacity="0.9" /></svg>
      </div>
    ))}
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" style={quiet ? { filter: 'blur(3px)' } : undefined}>
      <circle cx="330" cy="120" r="44" fill="#ffe066" /><circle cx="330" cy="120" r="60" fill="#ffe066" opacity="0.3" />
      <path d="M-40 470c80-90 170-90 240-20 60-70 160-70 260 10v400H-40z" fill="#8fd65a" />
      <path d="M-40 540c120-70 230-60 300-10 60-20 120-20 200 10v320H-40z" fill="#6dc23c" />
      <path d="M150 800c10-90 60-130 20-190-30-40 10-60 40-76 10 30 70 40 60 100-10 50 40 90 60 166z" fill="#f0d09a" />
      <path d="M-40 650c90-40 160-30 210 10v200H-40zM440 650c-90-40-150-30-190 20l20 190h170z" fill="#54aa2a" />
      {/* trees */}
      {[[40, 470, 1], [372, 462, 1.1], [318, 480, 0.7], [92, 486, 0.7]].map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}><path d="M-7 0h14v52H-7z" fill="#8a5527" /><circle cx="0" cy="-18" r="36" fill="#3f9424" /><circle cx="-22" cy="4" r="24" fill="#3f9424" /><circle cx="22" cy="4" r="24" fill="#3f9424" /><circle cx="-9" cy="-28" r="14" fill="#6dc23c" opacity="0.7" /></g>
      ))}
      {/* fence */}
      <g fill="#fff6e8" stroke="#c9a878" strokeWidth="2">
        {[0, 24, 48, 72, 96].flatMap(x => [x, 304 + x]).map(x => <path key={x} d={`M${x} 566l8-9 8 9v42h-16z`} />)}
        <path d="M-4 576h120v8H-4zM300 576h120v8H300z" />
      </g>
      {!quiet && (
        <>
          {/* doghouse */}
          <g stroke="#5b2a10" strokeWidth="4" strokeLinejoin="round">
            <path d="M232 520h112v92H232z" fill="#e0913f" /><path d="M216 526l72-66 72 66-12 12-60-54-60 54z" fill="#f0443e" /><path d="M264 612v-40a24 24 0 0 1 48 0v40z" fill="#4a2410" />
          </g>
          <text x="288" y="536" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff6e8" fontFamily="Fredoka">BENEK</text>
          {/* Benek sitting in front */}
          <g className="animate-bob" style={{ transformOrigin: '160px 660px' }} stroke="#2b2140" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
            <path d="M212 628c26 6 36-16 30-30" fill="none" stroke="#2b2140" strokeWidth="16" /><path d="M212 628c26 6 36-16 30-30" fill="none" stroke="#c9803c" strokeWidth="9" />
            <path d="M118 654c-8-60 10-92 46-92s56 32 50 92z" fill="#c9803c" /><path d="M142 654c-6-46 4-70 22-70s28 24 22 70z" fill="#fff6e8" />
            <ellipse cx="132" cy="654" rx="22" ry="10" fill="#fff6e8" /><ellipse cx="196" cy="654" rx="22" ry="10" fill="#fff6e8" />
            <path d="M132 566h66l-6 14h-54z" fill="#e33b3b" /><circle cx="165" cy="584" r="8" fill="#ffd633" />
            <path d="M165 466c40 0 56 24 56 56s-22 52-56 52-56-20-56-52 16-56 56-56z" fill="#c9803c" />
            <path d="M165 466c12 0 15 16 15 33s23 22 21 39c2 24-15 36-36 36s-38-12-36-36c-2-17 21-22 21-39s3-33 15-33z" fill="#fff6e8" />
            <path d="M118 484c-28 2-40 34-34 68 4 18 20 18 28 4 8-16 4-44 14-62zM212 484c28 2 40 34 34 68-4 18-20 18-28 4-8-16-4-44-14-62z" fill="#7a4420" />
            <ellipse cx="165" cy="532" rx="14" ry="10" fill="#2b2140" />
            <path d="M144 548c8 12 34 12 42 0-2 24-40 24-42 0z" fill="#8f1f2c" /><path d="M156 556h18v14a9 9 0 0 1-18 0z" fill="#ff7d92" />
          </g>
          <g><ellipse cx="142" cy="510" rx="10" ry="13" fill="#fff" /><ellipse cx="188" cy="510" rx="10" ry="13" fill="#fff" /><circle cx="145" cy="512" r="6.500" fill="#2b2140" /><circle cx="185" cy="512" r="6.500" fill="#2b2140" /><circle cx="147" cy="509" r="2.200" fill="#fff" /><circle cx="187" cy="509" r="2.200" fill="#fff" /></g>
        </>
      )}
      {[[60, 690, '#ff8fb0'], [100, 740, '#ffe066'], [330, 700, '#ffe066'], [372, 752, '#ff8fb0'], [28, 760, '#fff'], [300, 762, '#fff']].map(([x, y, c]) => (
        <g key={`${x}`} transform={`translate(${x} ${y})`} fill={c as string}>{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="0" cy="-8" r="6" transform={`rotate(${a})`} />)}<circle r="5" fill="#f7a81b" /></g>
      ))}
    </svg>
    {!quiet && built.slice(-SPOTS.length).map((icon, i) => (
      <span key={i} className="absolute text-4xl -translate-x-1/2" style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` }}>{icon}</span>
    ))}
    {quiet && <div className="absolute inset-0 bg-[#1b3f8a]/35" />}
  </div>
);
