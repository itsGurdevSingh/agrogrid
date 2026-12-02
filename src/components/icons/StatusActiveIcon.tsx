import { Icon, type IconProps } from './Icon';

export function StatusActiveIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" />
    </Icon>
  );
}
