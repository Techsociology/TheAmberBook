import type { GlassType } from "../types";

interface GlassIconProps {
  type: GlassType;
  className?: string;
}

const common = {
  fill: "none",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export default function GlassIcon({ type, className = "h-8 w-8" }: GlassIconProps) {
  const props = { ...common, className, viewBox: "0 0 48 48", stroke: "currentColor" };

  switch (type) {
    case "coupe":
      return (
        <svg {...props}>
          <path d="M12 8c0 8 5.5 13 12 13s12-5 12-13" />
          <path d="M12 8h24" />
          <path d="M24 21v14" />
          <path d="M15 39h18" />
          <path d="M24 35v4" />
        </svg>
      );
    case "martini":
      return (
        <svg {...props}>
          <path d="M8 9h32L24 25 8 9z" />
          <path d="M24 25v14" />
          <path d="M15 39h18" />
          <path d="M20 15l3 3" />
        </svg>
      );
    case "margarita":
      return (
        <svg {...props}>
          <path d="M7 10c6 0 10 6 17 6s11-6 17-6" />
          <path d="M7 10c0 9 8 15 17 16 9-1 17-7 17-16" />
          <path d="M24 26v13" />
          <path d="M15 39h18" />
        </svg>
      );
    case "rocks":
      return (
        <svg {...props}>
          <rect x="10" y="14" width="28" height="24" rx="2" />
          <path d="M10 26h28" />
          <path d="M15 20l4 3" />
        </svg>
      );
    case "highball":
      return (
        <svg {...props}>
          <path d="M14 10h20l-2 30H16z" />
          <path d="M14.6 20h18.8" />
          <path d="M15.6 30h16.8" />
        </svg>
      );
    case "collins":
      return (
        <svg {...props}>
          <path d="M16 8h16l-1.4 34h-13.2z" />
          <path d="M15.4 18h17.2" />
          <path d="M16.1 28h15.8" />
        </svg>
      );
    case "hurricane":
      return (
        <svg {...props}>
          <path d="M17 6c-3 8 -6 12 -6 18a13 13 0 0 0 26 0c0-6-3-10-6-18" />
          <path d="M14 24c3 3 6 4 10 4s7-1 10-4" />
          <path d="M24 40v3" />
          <path d="M17 44h14" />
        </svg>
      );
    case "flute":
      return (
        <svg {...props}>
          <path d="M20 6c0 10 1.5 16 4 20 2.5-4 4-10 4-20" />
          <path d="M24 26v12" />
          <path d="M17 40h14" />
          <path d="M20 12h8" />
        </svg>
      );
    case "wine":
      return (
        <svg {...props}>
          <path d="M15 8c0 9 3 15 9 15s9-6 9-15" />
          <path d="M15 8h18" />
          <path d="M24 23v13" />
          <path d="M16 39h16" />
        </svg>
      );
    case "mule":
      return (
        <svg {...props}>
          <path d="M13 16h22v20a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" />
          <path d="M35 20h3a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-3" />
          <path d="M13 16c0-3 2-5 5-5h9c3 0 5 2 5 5" />
        </svg>
      );
    case "mug":
      return (
        <svg {...props}>
          <path d="M11 14h20v20a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z" />
          <path d="M31 18h4a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4h-4" />
          <path d="M15 14c1-4 3-6 6-7" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <rect x="10" y="14" width="28" height="24" rx="2" />
        </svg>
      );
  }
}
