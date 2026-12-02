import { Icon, type IconProps } from './Icon';

export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3" /><path d="M12 2.500v3" /><path d="M12 18.500v3" /><path d="m4.9 4.9 2.1 2.1" /><path d="m17 17 2.1 2.1" /><path d="M2.5 12h3" /><path d="M18.5 12h3" /><path d="m4.9 19.1 2.1-2.1" /><path d="M17 7l2.1-2.1" />
    </Icon>
  );
}
