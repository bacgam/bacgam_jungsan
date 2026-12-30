// Small vector illustration assembled locally. No remote assets.
export function Artwork() {
  return (
    <svg className="art" aria-hidden="true" viewBox="0 0 400 240" fill="none">
      <defs>
        {[
          ["front", "#c1bbff", "#9181ff", "#6b54ee"],
          ["side", "#9a8bff", "#6041c5", "#4c34b9"],
          ["key", "#fff", "#f9f8ff", "#dddbff"],
          ["paper", "#fff", "#fcfcff", "#e2e4ff"],
          ["gold", "#fff1a6", "#ffcf4d", "#ffa51c"],
          ["edge", "#ffca45", "#ff9400", "#ef8000"],
          ["screen", "#40388a", "#322978", "#6159ab"],
          ["plus", "#ffec91", "#ffcb46", "#ffa520"],
        ].map(([id, a, b, c]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2=".7" y2="1">
            <stop stopColor={a} />
            <stop offset=".55" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        <filter id="shade" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="drop" x="-60%" y="-60%" width="220%" height="240%">
          <feDropShadow
            dx="0"
            dy="7"
            stdDeviation="7"
            floodColor="#5540bb"
            floodOpacity=".26"
          />
        </filter>
        <path id="star" d="M0 -13Q2 -2 12 0Q2 2 0 13Q-2 2 -12 0Q-2 -2 0 -13" />
        <g id="coin">
          <circle cy="5" r="27" fill="url(#edge)" />
          <circle r="27" fill="url(#gold)" stroke="#ffe487" strokeWidth="1.5" />
          <circle r="21" stroke="#f6a32b" strokeWidth="2" />
          <circle cy="1" r="19.7" stroke="#ffec95" strokeWidth="1.5" />
          <path
            d="M-11 -8L-6 9L0 -6L6 9L11 -8M-14 -1H14"
            stroke="#ec8a16"
            transform="translate(0 1)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3.6"
          />
          <path
            d="M-11 -8L-6 9L0 -6L6 9L11 -8M-14 -1H14"
            stroke="#fff7cd"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3.5"
          />
        </g>
      </defs>
      <ellipse
        cx="216"
        cy="204"
        rx="125"
        ry="12"
        fill="#a496f2"
        opacity=".32"
        filter="url(#shade)"
      />
      <g transform="translate(88 52) rotate(-13 58 72)" filter="url(#drop)">
        <rect x="0" y="4" width="123" height="147" rx="13" fill="#bcbcf4" />
        <rect
          width="123"
          height="147"
          rx="13"
          fill="url(#paper)"
          stroke="#fff"
          strokeWidth="1.5"
        />
        <rect x="17" y="18" width="55" height="8" rx="4" fill="#a39af8" />
        {[42, 69, 96].map((y, i) => (
          <g key={y} transform={"translate(16 " + y + ")"}>
            <rect
              width="15"
              height="15"
              rx="4"
              fill={i === 2 ? "#dad6ff" : "#8d7dff"}
            />
            <path
              d="M3.7 7l2.7 3L11.7 5"
              stroke="white"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="23"
              y="4"
              width={i === 1 ? 49 : 60}
              height="6.5"
              rx="3"
              fill="#d6d8f4"
            />
          </g>
        ))}
        <path
          d="M17 126H102"
          stroke="#d0cff2"
          strokeWidth="2.5"
          strokeDasharray="5 4"
        />
      </g>
      <g transform="translate(174 32) rotate(13 65 80)" filter="url(#drop)">
        <rect x="-6" y="8" width="126" height="162" rx="21" fill="url(#side)" />
        <rect x="-3" y="3" width="126" height="162" rx="21" fill="#7d68ed" />
        <rect
          width="126"
          height="162"
          rx="20"
          stroke="#c4baff"
          strokeWidth="1.6"
          fill="url(#front)"
        />
        <rect x="12" y="13" width="102" height="40" rx="10" fill="#b5afff" />
        <rect
          x="12"
          y="11"
          width="102"
          height="40"
          rx="10"
          fill="url(#screen)"
        />
        <path
          d="M17 36V22Q17 16 25 16H100"
          stroke="#2e2871"
          opacity=".5"
          strokeWidth="3"
        />
        <g
          transform="translate(90 21)"
          stroke="#eff5ff"
          strokeWidth="3.3"
          strokeLinecap="round"
        >
          <rect width="12" height="20" rx="4" />
          <path d="M-7 20h.1" />
        </g>
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const big = r === 2 && c === 3;
            if (r === 3 && c === 3) return null;
            return (
              <g
                key={r + "-" + c}
                transform={
                  "translate(" + (12 + 26 * c) + " " + (61 + 23 * r) + ")"
                }
              >
                <rect
                  y="3.5"
                  x="-1"
                  width="21"
                  height={big ? 40 : 17}
                  rx="5.4"
                  fill={big ? "#ed8611" : "#6050c6"}
                />
                <rect
                  y="1.7"
                  width="21"
                  height={big ? 40 : 17}
                  rx="5.4"
                  fill={big ? "#ffa00b" : "#c5c4f7"}
                />
                <rect
                  width="21"
                  height={big ? 40 : 17}
                  rx="5.4"
                  fill={big ? "url(#plus)" : r === 0 ? "#ccc6ff" : "url(#key)"}
                />
                {big && (
                  <path
                    d="M5 20H16M10.5 14.5V25.5"
                    stroke="white"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          }),
        )}
      </g>
      <g filter="url(#drop)">
        <use
          href="#coin"
          transform="translate(100 175) rotate(-18) scale(1.1)"
        />
        <use
          href="#coin"
          transform="translate(316 87) rotate(24) scale(.72 .8)"
        />
      </g>
      <use href="#star" transform="translate(62 86)" fill="#a799ff" />
      <use href="#star" transform="translate(330 150) scale(.9)" fill="#fff" />
      <use
        href="#star"
        transform="translate(155 25) scale(.63)"
        fill="#ffc648"
      />
      <use
        href="#star"
        transform="translate(337 46) scale(.55)"
        fill="#9284fc"
      />
      <circle cx="64" cy="136" r="4" fill="#fff" />
      <circle cx="296" cy="192" r="4" fill="#b4a2ff" />
    </svg>
  );
}
