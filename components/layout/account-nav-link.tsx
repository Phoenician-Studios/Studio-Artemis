import Link from "next/link";
import { routes } from "@/lib/routes";

type AccountNavLinkProps = {
  isSignedIn: boolean;
};

export const AccountNavLink = ({ isSignedIn }: AccountNavLinkProps) => (
  <Link
    href={isSignedIn ? routes.portal : routes.signIn}
    className="whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
  >
    {isSignedIn ? "Portal" : "Sign in"}
  </Link>
);
