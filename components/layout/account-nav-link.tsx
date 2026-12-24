import { NavLink } from "@/components/layout/nav-link";
import { routes } from "@/lib/routes";

type AccountNavLinkProps = {
  isSignedIn: boolean;
};

export const AccountNavLink = ({ isSignedIn }: AccountNavLinkProps) => (
  <NavLink href={isSignedIn ? routes.portal : routes.signIn}>
    {isSignedIn ? "Portal" : "Sign in"}
  </NavLink>
);
