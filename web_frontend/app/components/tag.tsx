import { ReactNode } from "react";

interface TagProps {
  children: ReactNode;
  icon?: ReactNode;
  ghost?: boolean;
  iconColor?: string;
  className?: string;
}

export default function Tag({ children, icon, ghost, iconColor, className = '' }: TagProps) {
  const rootClass = `chip ${ghost ? 'chip--ghost' : ''} ${className}`.trim();
  return (
    <div className={rootClass}>
      {icon && <span className="chip__icon" style={iconColor ? { color: iconColor } : undefined}>{icon}</span>}
      <span className="chip__label">{children}</span>
    </div>
  );
}