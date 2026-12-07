"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { canUsePlayerFeatures } from "@/lib/client-authorization";

interface PlayerFeatureLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}

export default function PlayerFeatureLink({
  href,
  className,
  children,
  onClick,
}: PlayerFeatureLinkProps) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { redirectToSignIn } = useClerk();
  const router = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    event.preventDefault();
    if (!isLoaded) return;
    if (!isSignedIn) {
      toast.info("Sign in with a player account to access this section.");
      redirectToSignIn({ redirectUrl: href });
      return;
    }
    if (!canUsePlayerFeatures(user)) {
      toast.info("This section is only available to verified player accounts.");
      return;
    }

    router.push(href);
  };

  return (
    <Link href={href} className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}
