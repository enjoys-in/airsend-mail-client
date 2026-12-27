import Image from "next/image";
import React from "react";
import { AirsendLogo } from "@/components/shared/airsend-logo";

export const LogoImage = ({ w = 256 }: { w?: number }) => {
  const size = w <= 140 ? "sm" : w >= 360 ? "lg" : "md";
  return (
    <div className="group/logo inline-flex items-center">
      <AirsendLogo size={size} />
    </div>
  );
};

export const FavIcon = ({ w = 32 }: { w?: number }) => {
  return (
    <Image
      src="/favicon.png"
      alt="logo"
      priority
      width={w}
      height={w}
    />
  );
};
