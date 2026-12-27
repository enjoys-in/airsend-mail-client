import { Link } from "../../_lib/navigation";
import useProjectStore from "../../_store/project";
import { AirsendLogo } from "@/components/shared/airsend-logo";

type LogoProps = {
  className?: string;
};

export function Logo({ className = "" }: LogoProps) {
  const { setProject } = useProjectStore();

  return (
    <Link
      onClick={() => {
        setProject(undefined);
      }}
      to="/dashboard"
      className={`group/logo inline-flex w-auto items-center ${className}`}
    >
      <AirsendLogo size="sm" />
    </Link>
  );
}
