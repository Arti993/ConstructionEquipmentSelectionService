import Link from "next/link";
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="ConstructionEquipmentSelectionService">
      <svg
        width="35"
        height="35"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="currentColor" />
        <path
          d="M9 27h18M14 27V10h13M10 10h19M14 10l10 5H10l4-5M25 10v10m-3 0a3 3 0 0 0 6 0"
          stroke="white"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>
      <span>
        Construction<wbr />Equipment<wbr />Selection<wbr />Service<small>COMMERCIAL PROPOSALS</small>
      </span>
    </Link>
  );
}
