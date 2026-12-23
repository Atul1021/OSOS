export function SiosEmblem({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Konark sun-wheel arc */}
      <path
        d="M8.5 14.5C8.5 10.358 11.858 7 16 7C20.142 7 23.5 10.358 23.5 14.5"
        stroke="#FCD34D"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M16 4V6.2M10.2 6.4L11.6 8M21.8 6.4L20.4 8M6.5 11.5L8.5 12.2M25.5 11.5L23.5 12.2"
        stroke="#FDE68A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Flame of knowledge */}
      <path
        d="M16 10.2C17.4 11.8 17.8 13.4 16 15C14.2 13.4 14.6 11.8 16 10.2Z"
        fill="#FDE68A"
      />
      {/* Open book */}
      <path
        d="M6.5 17.5C9.5 16.5 13 17 16 19C19 17 22.5 16.5 25.5 17.5V24.5C22.5 23.5 19 24 16 26C13 24 9.5 23.5 6.5 24.5V17.5Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <path d="M16 19V26" stroke="#087EA4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
