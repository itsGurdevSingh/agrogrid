import { Icon, type IconProps } from './Icon';

export function LinemanIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8" r="3.5" /><path d="M7 8a5 5 0 0 1 10 0" /><path d="M5 8h14" /><path d="M5 21v-1a7 7 0 0 1 14 0v1" />
    </Icon>
  );
}
