import { Icon, type IconProps } from './Icon';

export function StatusQueuedIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" />
    </Icon>
  );
}
