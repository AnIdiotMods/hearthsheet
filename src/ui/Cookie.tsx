// The cookie clicker: a cookie beside the app's name that counts every click.
import { useState } from 'react';
import { Img } from './images';

export interface CookieState { count: number; image?: string }

/** A plain drawn cookie, used until the player picks their own picture. */
export function CookieDrawing() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="29" fill="#c8893f" stroke="#8a5a24" strokeWidth="3" />
      <circle cx="32" cy="32" r="24" fill="#d99b52" />
      {[[22, 20, 4], [40, 18, 3.5], [44, 34, 4], [27, 37, 3.5], [35, 47, 3], [18, 31, 2.5], [48, 46, 2.5], [33, 28, 2.5]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.8} fill="#4a2a14" transform={`rotate(${i * 37} ${x} ${y})`} />
      ))}
    </svg>
  );
}

export function CookieButton({ cookie, onClick }: { cookie: CookieState; onClick: () => void }) {
  const [pops, setPops] = useState<number[]>([]);
  return (
    <button className="cookie-button" aria-label={`Cookie, clicked ${cookie.count} times`}
      onClick={() => {
        onClick();
        const key = Date.now() + Math.random();
        setPops((p) => [...p.slice(-4), key]);
        window.setTimeout(() => setPops((p) => p.filter((k) => k !== key)), 1000);
      }}>
      {cookie.image ? <Img id={cookie.image} alt="" /> : <CookieDrawing />}
      {pops.map((k, i) => <span key={k} className="cookie-pop" aria-hidden>{cookie.count - (pops.length - 1 - i)}</span>)}
    </button>
  );
}
