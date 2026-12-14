export function TreasureChest() {
  return (
    <svg
      viewBox="0 0 180 140"
      className="h-28 w-36 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transform-none"
      aria-hidden="true"
    >
      <ellipse cx="92" cy="121" rx="66" ry="12" fill="#101820" opacity=".4" />

      <path d="M22 51L93 84V124L22 91Z" fill="#956038" />
      <path d="M93 84L157 50V90L93 124Z" fill="#66432c" />
      <path d="M22 51L93 84L157 50L87 18Z" fill="#c99554" />

      <path d="M22 51V40L87 8L157 40V50L93 84Z" fill="#b47c43" />
      <path d="M22 40L93 72L157 40L87 8Z" fill="#d0a063" />

      <path d="M38 32L109 64L119 59L48 27Z" fill="#efc970" />
      <path d="M38 32V99L48 104V27L38 32Z" fill="#d5aa55" />

      <path d="M77 14L147 46L137 51L67 19Z" fill="#efc970" />
      <path d="M93 72L157 40V46L93 78Z" fill="#d5aa55" />
      <path d="M22 40L93 72V78L22 46Z" fill="#edc16b" />

      <path d="M61 65L80 74V93L61 84Z" fill="#f4cf77" />
      <path d="M67 73L74 76V84L67 81Z" fill="#805b32" />

      <path
        d="M17 15H27M22 10V20M145 10H155M150 5V15"
        stroke="#f4cf77"
        strokeWidth="3"
        className="motion-safe:animate-pulse"
      />
    </svg>
  );
}
