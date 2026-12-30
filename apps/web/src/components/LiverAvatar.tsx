import { useState } from "react";

interface LiverAvatarProps {
  name: string;
  avatarUrl?: string;
  colorHex: string;
  oshiMark: string;
  size?: "xs" | "sm" | "md" | "lg";
  graduated?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<LiverAvatarProps["size"]>, string> = {
  xs: "h-4 w-4 text-[9px]",
  sm: "h-6 w-6 text-xs",
  md: "h-11 w-11 text-xl",
  lg: "h-16 w-16 text-3xl",
};

export function LiverAvatar({
  name,
  avatarUrl,
  colorHex,
  oshiMark,
  size = "sm",
  graduated = false,
}: LiverAvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(avatarUrl) && !failed;
  const ringStyle = graduated ? "dashed" : "solid";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full text-white shadow-sm transition-transform duration-300 ease-out ${SIZE_CLASSES[size]}`}
      style={{
        backgroundColor: colorHex,
        borderWidth: size === "xs" ? 1 : 2,
        borderStyle: ringStyle,
        borderColor: graduated ? "#94a3b8" : colorHex,
      }}
      title={name}
    >
      {showImage ? (
        <img
          src={avatarUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{oshiMark}</span>
      )}
    </span>
  );
}
