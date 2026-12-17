import { jest } from "@jest/globals";
import type { AnchorHTMLAttributes, SVGProps } from "react";

export function mockRouterLinks() {
  function Link({
    to,
    onClick,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
    return (
      <a
        href={to}
        {...props}
        onClick={(event) => {
          event.preventDefault();
          onClick?.(event);
        }}
      />
    );
  }
  jest.unstable_mockModule("react-router-dom", () => ({ Link, NavLink: Link }));
}

export function mockIcons() {
  const Icon = (props: SVGProps<SVGSVGElement>) => <svg {...props} />;
  jest.unstable_mockModule("lucide-react", () => ({ ChevronDown: Icon, LoaderCircle: Icon }));
}
