export function IntrofolioMark({ size = 24 }) {
  return (
    <svg
      className="folio-svg"
      viewBox="0 0 28 28"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="5"
        width="15"
        height="19"
        rx="3.5"
        transform="rotate(-10 10.5 14.5)"
        fill="#14110f"
      />
      <rect
        x="10"
        y="4"
        width="15"
        height="19"
        rx="3.5"
        transform="rotate(7 17.5 13.5)"
        fill="#f2c8a0"
        stroke="#14110f"
        strokeWidth="1.8"
      />
      <circle cx="17.5" cy="10" r="1.8" fill="#a67438" />
    </svg>
  );
}

export default function Wordmark() {
  return (
    <a className="wordmark" href="/" aria-label="Introfolio home">
      <IntrofolioMark size={26} />
      Introfolio
    </a>
  );
}
