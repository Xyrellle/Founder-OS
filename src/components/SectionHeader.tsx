import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type SectionHeaderProps = {
  id: string;
  title: string;
  icon?: ReactNode;
  viewAllTo?: string;
  viewAllLabel?: string;
  trailing?: ReactNode;
};

export default function SectionHeader({
  id,
  title,
  icon,
  viewAllTo,
  viewAllLabel = "View all",
  trailing,
}: SectionHeaderProps) {
  return (
    <div className="section-header">
      <div className="section-header-left">
        {icon ? (
          <span className="section-header-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <h2 id={id} className="section-header-title">
          {title}
        </h2>
      </div>
      {trailing
        ? trailing
        : viewAllTo ? (
            <Link to={viewAllTo} className="section-view-all">
              {viewAllLabel}
              <span aria-hidden="true"> →</span>
            </Link>
          ) : null}
    </div>
  );
}
