import type { MalaysianCompany } from "@/data/malaysianCompanies";

interface CompanyVisualProps {
  company: MalaysianCompany;
  size?: "small" | "medium" | "large";
  className?: string;
}

const sizeClasses: Record<NonNullable<CompanyVisualProps["size"]>, string> = {
  small: "h-9 w-9 rounded-lg text-xs",
  medium: "h-12 w-12 rounded-xl text-sm",
  large: "h-16 w-16 rounded-2xl text-lg",
};

/** A branded monogram fallback until approved official logo assets are supplied. */
export default function CompanyVisual({
  company,
  size = "medium",
  className = "",
}: CompanyVisualProps) {
  return (
    <span
      aria-label={`${company.shortName} company mark`}
      title={company.name}
      className={`inline-flex shrink-0 items-center justify-center border border-black/10 font-black tracking-tight shadow-sm ${sizeClasses[size]} ${className}`}
      style={{
        backgroundColor: company.visualColor,
        color: company.visualTextColor,
      }}
    >
      {company.monogram}
    </span>
  );
}
