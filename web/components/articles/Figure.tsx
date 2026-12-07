import type { ReactNode } from "react";
import type { FigureId } from "@/lib/articles";

/*
 * Hand-drawn diagrams for the guides. Flat shapes in the site palette, readable at
 * phone width, no external images. Each one explains a single idea from the text.
 */

const ink = "var(--color-ink)";
const cream = "var(--color-cream)";
const sun = "var(--color-sun)";
const mint = "var(--color-mint)";
const field = "var(--color-field)";
const leaf = "var(--color-leaf)";
const rust = "var(--color-rust)";

type BoxProps = {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  label?: string;
  sub?: string;
  color?: string;
};

function Box({ x, y, w, h, fill = "white", label, sub, color = ink }: BoxProps) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={fill} stroke={ink} strokeWidth={2.5} rx={4} />
      {label ? (
        <text
          x={x + w / 2}
          y={y + h / 2 + (sub ? -4 : 5)}
          textAnchor="middle"
          fontSize={15}
          fontWeight={700}
          fill={color}
        >
          {label}
        </text>
      ) : null}
      {sub ? (
        <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" fontSize={12} fill={color}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

function Arrow({
  x1,
  y1,
  x2,
  y2,
  label,
  dashed,
  color = ink,
  both,
  dy = -8,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  dashed?: boolean;
  color?: string;
  both?: boolean;
  dy?: number;
}) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (x: number, y: number, a: number) => {
    const size = 9;
    const p1 = [x - size * Math.cos(a - 0.45), y - size * Math.sin(a - 0.45)];
    const p2 = [x - size * Math.cos(a + 0.45), y - size * Math.sin(a + 0.45)];
    return `${x},${y} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`;
  };
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={dashed ? "6 5" : undefined}
      />
      <polygon points={head(x2, y2, angle)} fill={color} />
      {both ? <polygon points={head(x1, y1, angle + Math.PI)} fill={color} /> : null}
      {label ? (
        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + dy} textAnchor="middle" fontSize={12} fill={ink}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

function Phone({ x, y, w = 46, h = 84, face = true }: { x: number; y: number; w?: number; h?: number; face?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={ink} />
      <rect x={x + 4} y={y + 8} width={w - 8} height={h - 16} rx={3} fill={mint} />
      {face ? (
        <g fill={ink}>
          <circle cx={x + w * 0.35} cy={y + h * 0.42} r={3} />
          <circle cx={x + w * 0.65} cy={y + h * 0.42} r={3} />
          <path
            d={`M ${x + w * 0.33} ${y + h * 0.58} Q ${x + w / 2} ${y + h * 0.68} ${x + w * 0.67} ${y + h * 0.58}`}
            stroke={ink}
            strokeWidth={2.5}
            fill="none"
          />
        </g>
      ) : null}
    </g>
  );
}

function Label({ x, y, children, size = 13, anchor = "middle", weight = 400, fill = ink }: {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  fill?: string;
}) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} fontWeight={weight} fill={fill}>
      {children}
    </text>
  );
}

function Cross({ x, y }: { x: number; y: number }) {
  return (
    <g stroke={rust} strokeWidth={4} strokeLinecap="round">
      <line x1={x - 9} y1={y - 9} x2={x + 9} y2={y + 9} />
      <line x1={x + 9} y1={y - 9} x2={x - 9} y2={y + 9} />
    </g>
  );
}

function Tick({ x, y }: { x: number; y: number }) {
  return (
    <polyline
      points={`${x - 10},${y} ${x - 3},${y + 8} ${x + 11},${y - 9}`}
      stroke={field}
      strokeWidth={4}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

const drawings: Record<FigureId, { h: number; title: string; draw: () => ReactNode }> = {
  "camera-stream-path": {
    h: 300,
    title: "Cloud camera versus a direct phone-to-browser call",
    draw: () => (
      <>
        <Label x={20} y={28} anchor="start" weight={700}>Cloud camera</Label>
        <Box x={20} y={45} w={120} h={60} label="Camera" />
        <Box x={250} y={45} w={140} h={60} fill={rust} label="Company cloud" sub="stores every frame" />
        <Box x={500} y={45} w={120} h={60} label="App" />
        <Arrow x1={140} y1={75} x2={248} y2={75} label="all video" />
        <Arrow x1={390} y1={75} x2={498} y2={75} label="all video" />
        <Label x={20} y={170} anchor="start" weight={700}>This project</Label>
        <Phone x={50} y={185} w={44} h={80} />
        <Box x={500} y={200} w={120} h={60} label="Browser" />
        <Box x={250} y={145} w={140} h={44} fill={sun} label="Site" sub="introduces only" />
        <Arrow x1={98} y1={198} x2={248} y2={172} dashed label="handshake" dy={-14} />
        <Arrow x1={392} y1={172} x2={498} y2={208} dashed label="handshake" dy={-16} />
        <Arrow x1={98} y1={240} x2={498} y2={240} both color={field} label="encrypted video + audio, direct (or via a relay)" dy={22} />
      </>
    ),
  },
  "camera-placement": {
    h: 260,
    title: "Placement of a phone camera in a room",
    draw: () => (
      <>
        <rect x={60} y={30} width={520} height={200} fill="white" stroke={ink} strokeWidth={3} />
        <rect x={560} y={90} width={20} height={80} fill={mint} stroke={ink} strokeWidth={2} />
        <Label x={590} y={135} anchor="start">door</Label>
        <Phone x={80} y={40} w={26} h={44} face={false} />
        <path d="M 106 70 L 560 40 L 560 220 Z" fill={sun} opacity={0.35} />
        <Label x={300} y={140}>view: the door, from the far side of the room</Label>
      </>
    ),
  },
  "phone-mount": {
    h: 280,
    title: "Mounting a phone so the picture stays put",
    draw: () => (
      <>
        <rect x={40} y={210} width={300} height={16} fill={leaf} stroke={ink} strokeWidth={2.5} />
        <Label x={190} y={250}>shelf</Label>
        <rect x={150} y={60} width={70} height={130} rx={8} fill={ink} />
        <rect x={156} y={70} width={58} height={110} rx={3} fill={mint} />
        <rect x={140} y={92} width={14} height={34} fill={sun} stroke={ink} strokeWidth={2} />
        <rect x={216} y={92} width={14} height={34} fill={sun} stroke={ink} strokeWidth={2} />
        <rect x={176} y={190} width={18} height={20} fill={sun} stroke={ink} strokeWidth={2} />
        <path d="M 185 210 C 185 236, 250 236, 270 200 C 290 170, 320 190, 330 210" stroke={ink} strokeWidth={3} fill="none" />
        <Label x={360} y={80} anchor="start" weight={700}>Clamp the edges</Label>
        <Label x={360} y={100} anchor="start">lens, mic, and speaker clear</Label>
        <Label x={360} y={140} anchor="start" weight={700}>Air behind it</Label>
        <Label x={360} y={160} anchor="start">no corner, no box</Label>
        <Label x={360} y={200} anchor="start" weight={700}>Slack in the cable</Label>
        <Label x={360} y={220} anchor="start">the cable never holds the phone</Label>
        <Arrow x1={352} y1={95} x2={234} y2={108} />
        <Arrow x1={352} y1={210} x2={300} y2={200} />
      </>
    ),
  },
  "camera-heat": {
    h: 280,
    title: "Good and bad places for a phone camera",
    draw: () => {
      const spots = [
        { x: 20, title: "Open shelf", sub: "air on all sides", ok: true },
        { x: 175, title: "Sunny sill", sub: "glass + sun = oven", ok: false },
        { x: 330, title: "Closed cupboard", sub: "heat has nowhere to go", ok: false },
        { x: 485, title: "Balcony rail", sub: "rain, sun, theft", ok: false },
      ];
      return (
        <>
          {spots.map((spot) => (
            <g key={spot.title}>
              <rect x={spot.x} y={30} width={135} height={170} fill={spot.ok ? "white" : cream} stroke={ink} strokeWidth={2.5} />
              {spot.title === "Sunny sill" ? (
                <>
                  <circle cx={spot.x + 105} cy={60} r={16} fill={sun} stroke={ink} strokeWidth={2} />
                  <rect x={spot.x + 10} y={40} width={8} height={150} fill={mint} />
                </>
              ) : null}
              {spot.title === "Closed cupboard" ? (
                <rect x={spot.x + 10} y={40} width={115} height={150} fill="none" stroke={ink} strokeWidth={2} strokeDasharray="4 4" />
              ) : null}
              {spot.title === "Balcony rail" ? (
                <g stroke={ink} strokeWidth={2}>
                  {[0, 1, 2, 3].map((i) => (
                    <line key={i} x1={spot.x + 20 + i * 30} y1={45} x2={spot.x + 12 + i * 30} y2={70} />
                  ))}
                  <line x1={spot.x + 10} y1={160} x2={spot.x + 125} y2={160} strokeWidth={4} />
                </g>
              ) : null}
              <Phone x={spot.x + 50} y={spot.title === "Balcony rail" ? 100 : 95} w={34} h={60} face={spot.ok} />
              {spot.ok ? <Tick x={spot.x + 67} y={182} /> : <Cross x={spot.x + 67} y={182} />}
              <Label x={spot.x + 67} y={225} weight={700}>{spot.title}</Label>
              <Label x={spot.x + 67} y={245} size={12}>{spot.sub}</Label>
            </g>
          ))}
        </>
      );
    },
  },
  "night-light": {
    h: 260,
    title: "Infrared night vision compared with a phone and a lamp",
    draw: () => (
      <>
        <rect x={0} y={20} width={640} height={200} fill={ink} />
        <Phone x={30} y={80} w={36} h={64} face={false} />
        <path d="M 66 112 L 170 80 L 170 144 Z" fill={cream} opacity={0.85} />
        <Label x={118} y={175} fill={cream} size={12}>flashlight: a short cone</Label>
        <circle cx={430} cy={50} r={12} fill={sun} />
        <path d="M 430 60 L 330 210 L 530 210 Z" fill={sun} opacity={0.45} />
        <Label x={430} y={240} fill={ink} weight={700}>a lamp lights the scene itself</Label>
        <Label x={120} y={240} fill={ink}>phone: visible light only</Label>
        <Label x={250} y={110} fill={cream} size={12}>dark: noise, no detail</Label>
      </>
    ),
  },
  "robot-architecture": {
    h: 320,
    title: "Browser, phone, and motor board",
    draw: () => (
      <>
        <Box x={20} y={40} w={150} h={70} label="Browser" sub="drives, watches, talks" />
        <Box x={250} y={10} w={140} h={44} fill={sun} label="Site" sub="sign-in, introductions" />
        <rect x={440} y={20} width={190} height={150} fill="white" stroke={ink} strokeWidth={2.5} rx={4} />
        <Phone x={452} y={36} w={46} h={84} />
        <Label x={510} y={55} anchor="start" size={12}>camera ×2</Label>
        <Label x={510} y={73} anchor="start" size={12}>mic, speaker</Label>
        <Label x={510} y={91} anchor="start" size={12}>GPS, sensors</Label>
        <Label x={510} y={109} anchor="start" size={12}>LTE / Wi-Fi</Label>
        <Label x={535} y={152} weight={700}>Phone (the head)</Label>
        <Arrow x1={170} y1={52} x2={248} y2={36} dashed both />
        <Arrow x1={392} y1={36} x2={438} y2={52} dashed both />
        <Arrow x1={170} y1={92} x2={438} y2={110} both color={field} label="WebRTC: video, audio, control, telemetry" dy={20} />
        <Box x={445} y={225} w={180} h={70} fill={mint} label="Motor board" sub="Nano + HM-10 + 2× L9110S" />
        <Arrow x1={535} y1={172} x2={535} y2={223} both />
        <Label x={430} y={202} anchor="end" size={12}>Bluetooth LE: D / S / B</Label>
        <g>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <circle cx={250 + i * 45} cy={262} r={17} fill={ink} />
              <circle cx={250 + i * 45} cy={262} r={6} fill={cream} />
            </g>
          ))}
          <Label x={318} y={305}>4 gearmotors</Label>
          <Arrow x1={443} y1={262} x2={392} y2={262} />
        </g>
      </>
    ),
  },
  "motor-board-wiring": {
    h: 370,
    title: "Arduino Nano, HM-10, and two L9110S drivers",
    draw: () => (
      <>
        <Box x={10} y={110} w={140} h={70} label="HM-10" sub="BLE, 9600 baud" />
        <Box x={290} y={90} w={170} h={110} fill={mint} label="Arduino Nano" sub="ATmega328P, 5 V" />
        <Arrow x1={150} y1={130} x2={288} y2={130} />
        <Label x={219} y={122} size={12}>TX → D2</Label>
        <Arrow x1={288} y1={168} x2={152} y2={168} />
        <Label x={219} y={160} size={12}>D4 → 1k/2k → RX</Label>
        <Box x={490} y={10} w={140} h={60} fill={sun} label="Motor pack" sub="fuse + switch" />
        <Arrow x1={498} y1={72} x2={456} y2={96} dashed />
        <Label x={300} y={80} anchor="start" size={12}>A0: pack via 30k/10k</Label>
        <polyline points="560,72 560,246 120,246" fill="none" stroke={rust} strokeWidth={3} />
        <Arrow x1={120} y1={246} x2={120} y2={268} color={rust} />
        <Arrow x1={520} y1={246} x2={520} y2={268} color={rust} />
        <Label x={568} y={165} anchor="start" size={12}>2.5–12 V</Label>
        <Arrow x1={320} y1={202} x2={190} y2={268} />
        <Arrow x1={430} y1={202} x2={470} y2={268} />
        <Box x={20} y={270} w={200} h={60} label="L9110S #1" sub="left: D5 D6 · D3 D7" />
        <Box x={420} y={270} w={200} h={60} label="L9110S #2" sub="right: D9 D10 · D11 D8" />
        <Label x={320} y={300} size={12}>common GND</Label>
        <Label x={320} y={360} size={12}>D0/D1 stay free for USB uploads</Label>
      </>
    ),
  },
  "motor-power": {
    h: 300,
    title: "Two separate power circuits",
    draw: () => (
      <>
        <Box x={20} y={40} w={130} h={64} fill={sun} label="Motor pack" sub="e.g. 2S, 7.4 V" />
        <Box x={190} y={50} w={80} h={44} label="Fuse" sub="close to +" />
        <Box x={310} y={50} w={90} h={44} label="Switch" sub="reachable" />
        <Box x={440} y={40} w={180} h={64} label="Motor drivers" sub="2× L9110S" />
        <Arrow x1={150} y1={72} x2={188} y2={72} />
        <Arrow x1={270} y1={72} x2={308} y2={72} />
        <Arrow x1={400} y1={72} x2={438} y2={72} />
        <Box x={440} y={140} w={180} h={50} fill={mint} label="Nano" sub="A0 reads pack via 30k/10k" />
        <line x1={530} y1={104} x2={530} y2={138} stroke={ink} strokeWidth={2.5} strokeDasharray="5 4" />
        <Label x={538} y={126} anchor="start" size={12}>shared GND</Label>
        <rect x={10} y={210} width={620} height={80} fill="none" stroke={field} strokeWidth={2.5} strokeDasharray="8 6" />
        <Label x={24} y={232} anchor="start" weight={700} fill={field}>Separate circuit</Label>
        <Box x={170} y={228} w={120} h={44} label="Power bank" />
        <Arrow x1={290} y1={250} x2={318} y2={250} />
        <Phone x={320} y={218} w={36} h={64} />
        <Label x={372} y={256} anchor="start" size={13}>never on the motor pack</Label>
      </>
    ),
  },
  "skid-steer": {
    h: 280,
    title: "Curve, pivot, and spin",
    draw: () => {
      const robot = (cx: number, left: number, right: number, title: string, sub: string) => (
        <g key={title}>
          <rect x={cx - 40} y={70} width={80} height={110} fill={mint} stroke={ink} strokeWidth={2.5} rx={6} />
          {[80, 150].map((y) => (
            <g key={y}>
              <rect x={cx - 54} y={y} width={14} height={26} fill={ink} />
              <rect x={cx + 40} y={y} width={14} height={26} fill={ink} />
            </g>
          ))}
          {left !== 0 ? (
            <Arrow x1={cx - 70} y1={left > 0 ? 160 : 90} x2={cx - 70} y2={left > 0 ? 160 - Math.abs(left) : 90 + Math.abs(left)} color={field} />
          ) : (
            <Label x={cx - 72} y={130} size={12}>0</Label>
          )}
          {right !== 0 ? (
            <Arrow x1={cx + 70} y1={right > 0 ? 160 : 90} x2={cx + 70} y2={right > 0 ? 160 - Math.abs(right) : 90 + Math.abs(right)} color={field} />
          ) : (
            <Label x={cx + 72} y={130} size={12}>0</Label>
          )}
          <Label x={cx} y={220} weight={700}>{title}</Label>
          <Label x={cx} y={240} size={12}>{sub}</Label>
        </g>
      );
      return (
        <>
          {robot(110, 70, 45, "Curve", "D 60 40")}
          {robot(320, 70, 0, "Pivot", "D 60 0")}
          {robot(530, 60, -60, "Spin", "D 50 -50")}
          <Label x={320} y={30}>Arrow length = wheel speed on that side</Label>
        </>
      );
    },
  },
  "video-delay": {
    h: 250,
    title: "How far the robot moves before it stops",
    draw: () => {
      const scale = 1600; // px per metre
      const segs = [
        { m: 0.1667, label: "video delay 400 ms", fill: rust },
        { m: 0.1042, label: "you react 250 ms", fill: sun },
        { m: 0.0417, label: "stop arrives 100 ms", fill: mint },
      ];
      let x = 40;
      return (
        <>
          <line x1={20} y1={170} x2={620} y2={170} stroke={ink} strokeWidth={3} />
          {segs.map((seg) => {
            const w = seg.m * scale;
            const node = (
              <g key={seg.label}>
                <rect x={x} y={110} width={w} height={40} fill={seg.fill} stroke={ink} strokeWidth={2} />
                <Label x={x + w / 2} y={100} size={12}>{seg.label}</Label>
                <Label x={x + w / 2} y={136} weight={700}>{Math.round(seg.m * 100)} cm</Label>
              </g>
            );
            x += w;
            return node;
          })}
          <Arrow x1={40} y1={200} x2={x} y2={200} both label="about 31 cm at 1.5 km/h" dy={26} />
          <Label x={40} y={60} anchor="start" weight={700}>Obstacle appears on screen → robot actually stops</Label>
        </>
      );
    },
  },
  "failsafe-layers": {
    h: 280,
    title: "Three layers of stop",
    draw: () => (
      <>
        <Box x={20} y={60} w={180} h={110} label="Browser" sub="let go, hidden tab, Esc" />
        <Box x={230} y={60} w={180} h={110} fill={mint} label="Phone" sub="no drive for 500 ms → S" />
        <Box x={440} y={60} w={180} h={110} fill={sun} label="Motor board" sub="silence 400 ms → coast" />
        <Arrow x1={200} y1={115} x2={228} y2={115} />
        <Arrow x1={410} y1={115} x2={438} y2={115} />
        <Label x={110} y={210} size={12}>asks for stop</Label>
        <Label x={320} y={210} size={12}>stops if the browser goes quiet</Label>
        <Label x={530} y={210} size={12}>stops if the phone goes quiet</Label>
        <Label x={320} y={250} weight={700}>Silence anywhere means the wheels stop.</Label>
      </>
    ),
  },
  "pairing-flow": {
    h: 240,
    title: "Pairing a phone to an account",
    draw: () => (
      <>
        <Phone x={30} y={60} w={60} h={110} face={false} />
        <rect x={38} y={100} width={44} height={22} fill="white" stroke={ink} strokeWidth={1.5} />
        <Label x={60} y={116} size={12} weight={700}>K7Q4</Label>
        <Label x={14} y={200} size={12} anchor="start">1. phone shows a code</Label>
        <Arrow x1={100} y1={115} x2={230} y2={115} label="you type it" />
        <Box x={235} y={70} w={170} h={90} label="Your account" sub="signed in, email or Google" />
        <Label x={320} y={200} size={12}>2. the account claims it</Label>
        <Arrow x1={410} y1={115} x2={530} y2={115} label="code is gone" />
        <Phone x={540} y={60} w={60} h={110} />
        <Label x={626} y={200} size={12} anchor="end">3. it shows its face</Label>
        <Arrow x1={570} y1={215} x2={60} y2={215} dashed label="remove from account → shows a new code" dy={18} />
      </>
    ),
  },
  "data-per-hour": {
    h: 250,
    title: "Mobile data per hour",
    draw: () => {
      const rows = [
        { label: "Small picture", mb: 91 },
        { label: "Small + second camera", mb: 215 },
        { label: "Sharp 720p", mb: 760 },
      ];
      return (
        <>
          {rows.map((row, i) => (
            <g key={row.label}>
              <Label x={190} y={60 + i * 60} anchor="end" weight={700}>{row.label}</Label>
              <rect x={200} y={40 + i * 60} width={row.mb * 0.4} height={30} fill={i === 2 ? rust : i === 1 ? sun : mint} stroke={ink} strokeWidth={2} />
              <Label x={210 + row.mb * 0.4} y={60 + i * 60} anchor="start">≈ {row.mb} MB / hour</Label>
            </g>
          ))}
          <Label x={320} y={235} size={12}>Includes audio, telemetry, and about 10 % overhead.</Label>
        </>
      );
    },
  },
  "three-paths": {
    h: 280,
    title: "Presence, media, and the motor link",
    draw: () => (
      <>
        <Box x={20} y={100} w={130} h={70} label="Browser" />
        <Phone x={300} y={90} w={50} h={90} />
        <Box x={490} y={100} w={130} h={70} fill={mint} label="Motor board" />
        <Arrow x1={150} y1={110} x2={296} y2={110} both dashed label="1. presence: is it online?" />
        <Arrow x1={150} y1={160} x2={296} y2={160} both color={field} label="2. media: the picture" dy={24} />
        <Arrow x1={354} y1={135} x2={488} y2={135} both label="3. wheels (BLE)" />
        <Label x={320} y={40} weight={700}>Three paths, three different faults</Label>
        <Label x={320} y={250} size={12}>Online with a black picture is a media fault, not a motor fault.</Label>
      </>
    ),
  },
  "wheel-size": {
    h: 250,
    title: "Wheel size and obstacles",
    draw: () => (
      <>
        <line x1={20} y1={200} x2={620} y2={200} stroke={ink} strokeWidth={3} />
        <rect x={150} y={176} width={40} height={24} fill={leaf} stroke={ink} strokeWidth={2} />
        <circle cx={120} cy={178} r={22} fill={ink} />
        <circle cx={120} cy={178} r={7} fill={cream} />
        <Cross x={170} y={150} />
        <Label x={130} y={235} size={12}>45 mm wheel: plows</Label>
        <rect x={497} y={176} width={40} height={24} fill={leaf} stroke={ink} strokeWidth={2} />
        <circle cx={430} cy={135} r={65} fill={ink} />
        <circle cx={430} cy={135} r={14} fill={cream} />
        <Tick x={540} y={150} />
        <Label x={440} y={235} size={12}>130 mm wheel: rolls over</Label>
        <Label x={320} y={40} weight={700}>A wheel climbs about a third of its diameter</Label>
      </>
    ),
  },
  tipping: {
    h: 260,
    title: "Centre of mass and tipping",
    draw: () => {
      const bot = (x: number, high: boolean) => (
        <g transform={`rotate(-12 ${x + 80} 200)`}>
          <rect x={x} y={170} width={160} height={20} fill={mint} stroke={ink} strokeWidth={2.5} />
          <circle cx={x + 20} cy={200} r={16} fill={ink} />
          <circle cx={x + 140} cy={200} r={16} fill={ink} />
          <rect x={x + 70} y={high ? 70 : 140} width={24} height={high ? 100 : 30} fill={ink} />
          <rect x={x + 55} y={high ? 40 : 150} width={54} height={high ? 30 : 20} fill={sun} stroke={ink} strokeWidth={2} />
          <circle cx={x + 82} cy={high ? 70 : 160} r={6} fill={rust} />
        </g>
      );
      return (
        <>
          {bot(40, true)}
          {bot(380, false)}
          <Cross x={140} y={30} />
          <Tick x={470} y={60} />
          <Label x={130} y={248} size={12}>battery high: tips in a rut</Label>
          <Label x={470} y={248} size={12}>battery low: stays upright</Label>
        </>
      );
    },
  },
  "crossing-map": {
    h: 260,
    title: "Village A to village B",
    draw: () => (
      <>
        <rect x={0} y={60} width={640} height={140} fill={leaf} opacity={0.35} />
        <path d="M 70 130 C 180 80, 260 190, 360 130 S 520 90, 570 130" stroke={ink} strokeWidth={3} strokeDasharray="10 6" fill="none" />
        <Box x={20} y={105} w={90} h={50} fill="white" label="Village A" />
        <Box x={530} y={105} w={90} h={50} fill="white" label="Village B" />
        <path d="M 300 60 L 300 200" stroke={field} strokeWidth={6} opacity={0.6} />
        <Label x={308} y={80} anchor="start" size={12}>ditch</Label>
        <Phone x={190} y={98} w={22} h={36} face={false} />
        <Label x={320} y={240} weight={700}>3.9 km of grass, field tracks, and ditches</Label>
        <Label x={320} y={40} size={12}>A person drives through the camera. GPS marks progress.</Label>
      </>
    ),
  },
  "route-hazards": {
    h: 300,
    title: "What to mark on the walk",
    draw: () => (
      <>
        <rect x={0} y={20} width={640} height={240} fill={leaf} opacity={0.3} />
        <path d="M 40 240 C 120 200, 140 120, 230 120 S 380 200, 460 120 S 560 50, 610 60" stroke={ink} strokeWidth={3} strokeDasharray="10 6" fill="none" />
        <g>
          <rect x={208} y={112} width={44} height={14} fill={ink} />
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1={212 + i * 9} y1={112} x2={212 + i * 9} y2={126} stroke={cream} strokeWidth={3} />
          ))}
          <Label x={230} y={102} size={12}>cattle grid</Label>
        </g>
        <g>
          <rect x={360} y={150} width={8} height={40} fill={ink} />
          <rect x={368} y={160} width={40} height={6} fill={ink} />
          <rect x={368} y={175} width={40} height={6} fill={ink} />
          <Label x={390} y={210} size={12}>gate</Label>
        </g>
        <rect x={0} y={250} width={640} height={30} fill={ink} opacity={0.75} />
        <Label x={520} y={270} fill={cream} size={12}>road: not a route</Label>
        <g>
          <ellipse cx={120} cy={185} rx={40} ry={14} fill={field} opacity={0.6} />
          <Label x={120} y={214} size={12}>mud</Label>
        </g>
        <g>
          <circle cx={520} cy={95} r={26} fill="none" stroke={rust} strokeWidth={3} strokeDasharray="4 4" />
          <Label x={520} y={138} size={12}>no signal</Label>
        </g>
      </>
    ),
  },
  telemetry: {
    h: 260,
    title: "Telemetry groups",
    draw: () => {
      const groups = ["gps", "motion", "phone", "net", "env", "board", "media"];
      return (
        <>
          <Phone x={30} y={80} w={56} h={100} />
          {groups.map((group, i) => (
            <g key={group}>
              <Arrow x1={90} y1={130} x2={250} y2={34 + i * 32} color={field} />
              <Box x={255} y={20 + i * 32} w={110} h={26} fill={i % 2 ? mint : "white"} />
              <Label x={310} y={38 + i * 32} weight={700}>{group}</Label>
            </g>
          ))}
          <Label x={400} y={120} anchor="start">about once a second</Label>
          <Label x={400} y={140} anchor="start">missing group = unknown</Label>
          <Label x={400} y={160} anchor="start">hints for the driver,</Label>
          <Label x={400} y={180} anchor="start">not steering</Label>
        </>
      );
    },
  },
  "audio-echo": {
    h: 240,
    title: "Where echo comes from",
    draw: () => (
      <>
        <rect x={420} y={30} width={14} height={180} fill={ink} />
        <Label x={445} y={120} anchor="start">hard wall</Label>
        <Phone x={180} y={70} w={50} h={90} />
        <path d="M 232 100 C 300 80, 360 80, 416 100" stroke={field} strokeWidth={3} fill="none" />
        <path d="M 416 130 C 360 150, 300 150, 236 134" stroke={rust} strokeWidth={3} fill="none" strokeDasharray="6 5" />
        <Label x={325} y={70}>your voice out of the speaker</Label>
        <Label x={325} y={175}>bounces back into the mic</Label>
        <Label x={205} y={215} weight={700}>lower volume, soft surface, away from the wall</Label>
      </>
    ),
  },
};

export function Figure({ id, caption }: { id: FigureId; caption: string }) {
  const drawing = drawings[id];
  return (
    <figure className="my-2 border-2 border-ink bg-white/70">
      <svg
        viewBox={`0 0 640 ${drawing.h}`}
        role="img"
        aria-label={`${drawing.title}. ${caption}`}
        className="block h-auto w-full"
        fontFamily="var(--font-sans)"
      >
        {drawing.draw()}
      </svg>
      <figcaption className="border-t-2 border-ink px-3 py-2 text-sm leading-relaxed">{caption}</figcaption>
    </figure>
  );
}

export const figureIds = Object.keys(drawings) as FigureId[];
