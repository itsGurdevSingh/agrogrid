import { Icon, type IconProps } from './Icon';

export function MakeUpPowerIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 12a8 8 0 1 1-2.5-5.8" /><path d="M20 4v4h-4" /><path d="M12.5 8 10 12h4l-2.5 4" />
    </Icon>
  );
}
