import { type ReactNode, useId } from "react";
import { SettingsRow } from "../settings-row";
import { Label } from "../../ui/label";
import { Switch } from "../../ui/switch";

type PreferenceSwitchRowProps = {
  title: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function PreferenceSwitchRow({
  title,
  description,
  checked,
  onCheckedChange,
}: PreferenceSwitchRowProps) {
  const id = useId();

  return (
    <SettingsRow
      className="flex-row items-center gap-6"
      title={<Label htmlFor={id}>{title}</Label>}
      description={description}
    >
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </SettingsRow>
  );
}
