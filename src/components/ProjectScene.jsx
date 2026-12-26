/* eslint-disable react/prop-types */
import '../styles/project-scenes.css';

// Small looping illustrations, one per featured project.
const scenes = {
  chat: <>
    <g className="chat-line c1"><rect x="70" y="42" width="150" height="38" rx="19" /><path d="M92 61h84" /></g>
    <g className="chat-line c2 is-reply"><rect x="190" y="94" width="142" height="38" rx="19" /><path d="M212 113h72" /></g>
    <g className="chat-line c3"><rect x="70" y="146" width="112" height="38" rx="19" /><path d="M92 165h46" /></g>
    <g className="chat-typing"><rect x="246" y="198" width="86" height="34" rx="17" /><circle cx="271" cy="215" r="4" /><circle cx="289" cy="215" r="4" /><circle cx="307" cy="215" r="4" /></g>
  </>,
  qevent: <>
    <g className="ticket t3"><path d="M110 76h180a8 8 0 0 1 8 8v22a14 14 0 0 0 0 28v22a8 8 0 0 1-8 8H110a8 8 0 0 1-8-8v-22a14 14 0 0 0 0-28V84a8 8 0 0 1 8-8z" /></g>
    <g className="ticket t2"><path d="M110 76h180a8 8 0 0 1 8 8v22a14 14 0 0 0 0 28v22a8 8 0 0 1-8 8H110a8 8 0 0 1-8-8v-22a14 14 0 0 0 0-28V84a8 8 0 0 1 8-8z" /></g>
    <g className="ticket t1"><path d="M110 76h180a8 8 0 0 1 8 8v22a14 14 0 0 0 0 28v22a8 8 0 0 1-8 8H110a8 8 0 0 1-8-8v-22a14 14 0 0 0 0-28V84a8 8 0 0 1 8-8z" /><path className="ticket-cut" d="M238 84v72" /><path className="ticket-text" d="M128 102h74M128 120h54M128 138h64" /><path className="ticket-star" d="m268 106 4.500 9.500 10.500 1.300-7.700 7.200 2 10.400-9.300-5.100-9.300 5.100 2-10.400-7.700-7.200 10.500-1.300z" /></g>
    {[[88, 48], [318, 60], [334, 188], [74, 196], [206, 40], [240, 214]].map(([x, y], i) => <circle className="confetti" style={{ '--i': i }} key={x} cx={x} cy={y} r="5" />)}
  </>,
  medify: <>
    <path className="heartbeat" pathLength="1" d="M0 130h30l12-26 18 58 18-80 18 74 12-26h184l12-26 18 58 18-80 18 74 12-26h40" />
    <rect className="calendar" x="112" y="38" width="176" height="184" rx="14" />
    <path className="calendar-top" d="M112 76h176M150 28v22M250 28v22" />
    {Array.from({ length: 16 }, (_, i) => <rect className={`slot${[5, 10, 12].includes(i) ? ' is-booked' : ''}`} style={{ '--i': i }} key={i} x={128 + (i % 4) * 38} y={90 + Math.floor(i / 4) * 32} width="30" height="24" rx="6" />)}
  </>,
  qkart: <>
    <g className="cart-items"><rect className="item i1" x="176" y="60" width="34" height="34" rx="6" /><circle className="item i2" cx="226" cy="78" r="18" /><path className="item i3" d="m252 94 20-36 20 36z" /></g>
    <g className="cart"><path d="M118 92h26l22 76h112l22-60H152" /><circle cx="184" cy="192" r="11" /><circle cx="262" cy="192" r="11" /></g>
    <path className="cart-road" d="M40 212h320" />
  </>,
};

export default function ProjectScene({ id }) {
  return <svg className={`project-scene scene-${id}`} viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{scenes[id]}</svg>;
}
